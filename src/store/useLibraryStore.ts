import { create } from 'zustand'
import type { AlbumRef, ArtistRef, ProviderStatus, SearchResults } from '@core/ipc'
import type { UnifiedPlaylist, UnifiedTrack } from '@core/types'
import { parseMusicUrl } from '@core/url'
import { toast } from './useToastStore'
import { applyPlaylistOrder, reorderPlaylistIds } from '@/lib/playlistOrder'
import { errorText, readStoredJson, writeStoredJson } from '@/lib/util'
import { t, tn } from '@/i18n'

export type LibraryFilter = 'all' | 'spotify' | 'ytmusic' | 'split'

export type View =
  | { kind: 'library' }
  | { kind: 'playlist'; playlistId: string }
  | { kind: 'search' }
  | { kind: 'history' }
  | { kind: 'discover' }
  | { kind: 'radio' }
  | { kind: 'album'; ref: AlbumRef }
  | { kind: 'artist'; ref: ArtistRef }

export interface TrackListState {
  tracks: UnifiedTrack[]
  loading: boolean
  error: string | null
}

interface SearchState {
  query: string
  loading: boolean
  results: SearchResults | null
}

interface LibraryState {
  playlists: UnifiedPlaylist[]
  /** Playlists opened from an external link (not part of the user's saved library). */
  externalPlaylists: Record<string, UnifiedPlaylist>
  providers: ProviderStatus[]
  loading: boolean
  loaded: boolean
  error: string | null
  filter: LibraryFilter
  view: View
  history: View[]
  tracks: Record<string, TrackListState>
  search: SearchState
  recentSearches: string[]

  loadCachedLibrary(): Promise<void>
  loadLibrary(options?: { silent?: boolean; retry?: boolean }): Promise<void>
  setFilter(filter: LibraryFilter): void
  navigate(view: View): void
  back(): void
  loadTracks(playlistId: string, force?: boolean): Promise<UnifiedTrack[]>
  openExternalPlaylist(playlist: UnifiedPlaylist, tracks: UnifiedTrack[]): void
  setSearchQuery(query: string): void
  removeRecentSearch(query: string): void
  clearRecentSearches(): void

  createHybrid(name: string, tracks?: UnifiedTrack[]): Promise<UnifiedPlaylist | null>
  renameHybrid(playlistId: string, name: string): Promise<void>
  deleteHybrid(playlistId: string): Promise<void>
  addToHybrid(playlistId: string, tracks: UnifiedTrack[]): Promise<void>
  removeFromHybrid(playlistId: string, trackIds: string[]): Promise<void>
  reorderHybridTrack(playlistId: string, fromIndex: number, toIndex: number): Promise<void>
  reorderPlaylist(fromId: string, toId: string, place: 'before' | 'after'): void
}

/** Built-in likes playlists are stored under English names (they sync between computers); show them in the app's language. */
const BUILT_IN_NAMES: Record<string, string> = {
  'hybrid:liked': 'Liked songs',
  'spotify:liked': 'Liked Songs',
  'ytmusic:LM': 'Liked Music'
}

function localizeBuiltIn(playlist: UnifiedPlaylist): UnifiedPlaylist {
  // A renamed one keeps its own name.
  const english = BUILT_IN_NAMES[playlist.id]
  return english && playlist.name === english ? { ...playlist, name: t(english) } : playlist
}

const SEARCH_DEBOUNCE_MS = 350
const MAX_HISTORY = 30
/** Automatic retries when a provider fails (e.g. PC just booted or woke up before Wi-Fi reconnected). */
const RETRY_DELAYS_MS = [3_000, 8_000, 15_000]
const RECENT_SEARCHES_KEY = 'spotitube.recentSearches'
const MAX_RECENT_SEARCHES = 10
const PLAYLIST_ORDER_KEY = 'spotitube.playlistOrder'
let searchTimer: number | null = null
let searchToken = 0
let libraryToken = 0
let retryTimer: number | null = null
let retryAttempt = 0

function clearRetryTimer(): void {
  if (retryTimer !== null) {
    window.clearTimeout(retryTimer)
    retryTimer = null
  }
}

function readPlaylistOrder(): string[] {
  const saved = readStoredJson(PLAYLIST_ORDER_KEY)
  if (!Array.isArray(saved)) return []
  return saved.filter((id): id is string => typeof id === 'string' && id.length > 0)
}

function writePlaylistOrder(ids: string[]): void {
  writeStoredJson(PLAYLIST_ORDER_KEY, ids)
}

function readRecentSearches(): string[] {
  const saved = readStoredJson(RECENT_SEARCHES_KEY)
  if (!Array.isArray(saved)) return []
  return saved.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).slice(0, MAX_RECENT_SEARCHES)
}

function writeRecentSearches(queries: string[]): void {
  writeStoredJson(RECENT_SEARCHES_KEY, queries.slice(0, MAX_RECENT_SEARCHES))
}

const VIEW_KEY = 'spotitube.lastView'
const FILTERS: LibraryFilter[] = ['all', 'spotify', 'ytmusic', 'split']

/** Where the app was left, so the next launch opens there (playlists are checked once the library loads). */
function readLastView(): { view: View; filter: LibraryFilter } {
  const fallback = { view: { kind: 'library' } as View, filter: 'all' as LibraryFilter }
  const saved = readStoredJson(VIEW_KEY) as { view?: View; filter?: LibraryFilter } | null
  if (!saved || typeof saved !== 'object') return fallback
  const view = saved.view
  const valid =
    view?.kind === 'library' ||
    view?.kind === 'search' ||
    view?.kind === 'history' ||
    view?.kind === 'discover' ||
    view?.kind === 'radio' ||
    ((view?.kind === 'album' || view?.kind === 'artist') && typeof view.ref?.name === 'string') ||
    (view?.kind === 'playlist' && typeof view.playlistId === 'string')
  return {
    view: valid ? (view as View) : fallback.view,
    filter: saved.filter && FILTERS.includes(saved.filter) ? saved.filter : fallback.filter
  }
}

function writeLastView(view: View, filter: LibraryFilter): void {
  writeStoredJson(VIEW_KEY, { view, filter })
}

const lastView = readLastView()

function sameView(a: View, b: View): boolean {
  if (a.kind !== b.kind) return false
  if (a.kind === 'playlist') return a.playlistId === (b as Extract<View, { kind: 'playlist' }>).playlistId
  if (a.kind === 'album' || a.kind === 'artist') {
    return JSON.stringify(a.ref) === JSON.stringify((b as Extract<View, { kind: 'album' | 'artist' }>).ref)
  }
  return true
}

export const useLibraryStore = create<LibraryState>((set, get) => {
  // Results only ever update the results: the text in the box is the user's, and it may have moved on
  // (more letters, a trailing space) while this search was out.
  const runSearch = async (query: string): Promise<void> => {
    const token = ++searchToken
    set((s) => ({ search: { ...s.search, loading: true } }))
    try {
      const results = await window.electronAPI.library.search(query)
      if (token !== searchToken) return
      const hasResults = results.spotify.length > 0 || results.ytmusic.length > 0
      set((s) => {
        if (!hasResults) return { search: { ...s.search, loading: false, results } }
        const lower = query.toLowerCase()
        const recentSearches = [query, ...s.recentSearches.filter((q) => q.toLowerCase() !== lower)].slice(0, MAX_RECENT_SEARCHES)
        writeRecentSearches(recentSearches)
        return { search: { ...s.search, loading: false, results }, recentSearches }
      })
    } catch (error) {
      if (token !== searchToken) return
      set((s) => ({ search: { ...s.search, loading: false, results: null } }))
      toast.error(t('Search failed: {error}', { error: errorText(error) }))
    }
  }

  const invalidateHybrid = (playlistId: string, tracks?: UnifiedTrack[]): void => {
    const next = { ...get().tracks }
    if (tracks) next[playlistId] = { tracks, loading: false, error: null }
    else delete next[playlistId]
    set({ tracks: next })
  }

  return {
    playlists: [],
    externalPlaylists: {},
    providers: [],
    loading: false,
    loaded: false,
    error: null,
    filter: lastView.filter,
    view: lastView.view,
    history: [],
    tracks: {},
    search: { query: '', loading: false, results: null },
    recentSearches: readRecentSearches(),

    async loadCachedLibrary() {
      try {
        const snapshot = await window.electronAPI.library.getCachedPlaylists()
        // Never overwrite a live load that already completed.
        if (get().loaded || snapshot.playlists.length === 0) return
        set({
          playlists: applyPlaylistOrder(snapshot.playlists.map(localizeBuiltIn), readPlaylistOrder()),
          providers: snapshot.providers
        })
      } catch {
        // Cache is best-effort; the live load right behind it is authoritative.
      }
    },

    async loadLibrary(options) {
      const silent = options?.silent ?? false
      if (!options?.retry) retryAttempt = 0
      clearRetryTimer()
      const token = ++libraryToken
      set({ loading: true, error: null })
      try {
        const snapshot = await window.electronAPI.library.getPlaylists()
        if (token !== libraryToken) return

        // If an authenticated provider failed and returned nothing, keep any playlists we already had in memory.
        const previous = get().playlists
        const failedIds = new Set(
          snapshot.providers.filter((p) => p.authenticated && p.error).map((p) => p.providerId)
        )
        const incoming = snapshot.playlists.map(localizeBuiltIn)
        const merged = [...incoming]
        for (const providerId of failedIds) {
          if (!incoming.some((p) => p.providerId === providerId)) {
            merged.push(...previous.filter((p) => p.providerId === providerId))
          }
        }

        const ids = new Set(merged.map((p) => p.id))
        // Drop cached tracks of playlists that disappeared (e.g. demo → real account), and of
        // playlists whose length changed behind our back (sync, likes).
        const counts = new Map(merged.map((p) => [p.id, p.trackCount]))
        const view = get().view
        const viewing = view.kind === 'playlist' ? view.playlistId : null
        const stale: string[] = []
        const tracks = Object.fromEntries(
          Object.entries(get().tracks).filter(([id, entry]) => {
            if (!ids.has(id)) return false
            // Only SpotiTube's own playlists report an exact count (service playlists skip unplayable items).
            const changed =
              id.startsWith('hybrid:') && !entry.loading && !entry.error && entry.tracks.length !== counts.get(id)
            if (changed) stale.push(id)
            // The open playlist keeps showing its old tracks until the fresh ones arrive.
            return !changed || id === viewing
          })
        )
        set({
          playlists: applyPlaylistOrder(merged, readPlaylistOrder()),
          providers: snapshot.providers,
          tracks,
          loading: false,
          loaded: true,
          view:
            view.kind === 'playlist' && !ids.has(view.playlistId) && !get().externalPlaylists[view.playlistId]
              ? { kind: 'library' }
              : view
        })
        if (viewing && stale.includes(viewing)) void get().loadTracks(viewing, true)

        const errors = snapshot.providers.filter((status) => status.error)
        if (errors.length === 0) {
          retryAttempt = 0
        } else {
          const canRetry = retryAttempt < RETRY_DELAYS_MS.length
          if (canRetry) {
            const delay = RETRY_DELAYS_MS[retryAttempt++]
            retryTimer = window.setTimeout(() => {
              retryTimer = null
              void get().loadLibrary({ silent: true, retry: true })
            }, delay)
          }
          // Avoid noisy toasts during boot/wake auto-retries; surface immediately on manual refresh or after retries run out.
          if (!silent || !canRetry) {
            for (const status of errors) {
              toast.error(`${status.providerId === 'spotify' ? 'Spotify' : 'YouTube Music'}: ${status.error}`)
            }
          }
        }
      } catch (error) {
        if (token !== libraryToken) return
        set({ loading: false, loaded: true, error: errorText(error) })
        if (retryAttempt < RETRY_DELAYS_MS.length) {
          const delay = RETRY_DELAYS_MS[retryAttempt++]
          retryTimer = window.setTimeout(() => {
            retryTimer = null
            void get().loadLibrary({ silent: true, retry: true })
          }, delay)
        }
      }
    },

    setFilter(filter) {
      set({ filter })
      if (get().view.kind !== 'library') get().navigate({ kind: 'library' })
    },

    navigate(view) {
      const current = get().view
      if (sameView(current, view)) return
      set({ view, history: [...get().history, current].slice(-MAX_HISTORY) })
      if (view.kind === 'playlist') void get().loadTracks(view.playlistId)
    },

    back() {
      const history = [...get().history]
      const previous = history.pop()
      if (previous) set({ view: previous, history })
    },

    async loadTracks(playlistId, force = false) {
      const cached = get().tracks[playlistId]
      if (cached && !force && (cached.loading || !cached.error)) return cached.tracks

      set({ tracks: { ...get().tracks, [playlistId]: { tracks: cached?.tracks ?? [], loading: true, error: null } } })
      try {
        const tracks = await window.electronAPI.library.getPlaylistTracks(playlistId)
        set({ tracks: { ...get().tracks, [playlistId]: { tracks, loading: false, error: null } } })
        return tracks
      } catch (error) {
        set({
          tracks: { ...get().tracks, [playlistId]: { tracks: [], loading: false, error: errorText(error) } }
        })
        return []
      }
    },

    openExternalPlaylist(playlist, tracks) {
      set((s) => ({
        externalPlaylists: { ...s.externalPlaylists, [playlist.id]: playlist },
        tracks: { ...s.tracks, [playlist.id]: { tracks, loading: false, error: null } }
      }))
      get().navigate({ kind: 'playlist', playlistId: playlist.id })
    },

    setSearchQuery(query) {
      // Every keystroke retires the search still in flight; the results on screen stay until the next one lands.
      searchToken++
      set({ search: { ...get().search, query } })
      if (searchTimer !== null) window.clearTimeout(searchTimer)
      const trimmed = query.trim()
      if (!trimmed || parseMusicUrl(trimmed)) {
        searchToken++
        set({ search: { query, loading: false, results: null } })
        return
      }
      searchTimer = window.setTimeout(() => void runSearch(trimmed), SEARCH_DEBOUNCE_MS)
    },

    removeRecentSearch(query) {
      const next = get().recentSearches.filter((q) => q !== query)
      writeRecentSearches(next)
      set({ recentSearches: next })
    },

    clearRecentSearches() {
      writeRecentSearches([])
      set({ recentSearches: [] })
    },

    async createHybrid(name, tracks) {
      try {
        let playlist = await window.electronAPI.hybrid.create(name)
        if (tracks?.length) playlist = await window.electronAPI.hybrid.addTracks(playlist.id, tracks)
        invalidateHybrid(playlist.id, tracks ?? [])
        toast.success(t('Created “{name}”', { name: playlist.name }))
        return playlist
      } catch (error) {
        toast.error(errorText(error))
        return null
      }
    },

    async renameHybrid(playlistId, name) {
      try {
        await window.electronAPI.hybrid.rename(playlistId, name)
      } catch (error) {
        toast.error(errorText(error))
      }
    },

    async deleteHybrid(playlistId) {
      try {
        await window.electronAPI.hybrid.delete(playlistId)
        invalidateHybrid(playlistId)
        if (get().view.kind === 'playlist') set({ view: { kind: 'library' } })
        toast.info(t('Playlist deleted'))
      } catch (error) {
        toast.error(errorText(error))
      }
    },

    async addToHybrid(playlistId, tracks) {
      try {
        const before = get().playlists.find((p) => p.id === playlistId)?.trackCount ?? 0
        const playlist = await window.electronAPI.hybrid.addTracks(playlistId, tracks)
        invalidateHybrid(playlistId)
        const added = playlist.trackCount - before
        const skipped = tracks.length - added
        if (added === 0) {
          toast.info(t('Already in {name}', { name: playlist.name }))
        } else if (skipped > 0) {
          toast.success(
            tn(added, 'Added {n} track to {name} ({skipped} already there)', 'Added {n} tracks to {name} ({skipped} already there)', {
              name: playlist.name,
              skipped
            })
          )
        } else if (added === 1) {
          toast.success(t('Added “{title}” to {name}', { title: tracks[0].title, name: playlist.name }))
        } else {
          toast.success(tn(added, 'Added {n} track to {name}', 'Added {n} tracks to {name}', { name: playlist.name }))
        }
      } catch (error) {
        toast.error(errorText(error))
      }
    },

    async reorderHybridTrack(playlistId, fromIndex, toIndex) {
      const cached = get().tracks[playlistId]
      if (!cached || fromIndex === toIndex) return
      const reordered = [...cached.tracks]
      const [moved] = reordered.splice(fromIndex, 1)
      if (!moved) return
      reordered.splice(toIndex, 0, moved)
      invalidateHybrid(playlistId, reordered)
      try {
        await window.electronAPI.hybrid.reorderTrack(playlistId, fromIndex, toIndex)
      } catch (error) {
        invalidateHybrid(playlistId, cached.tracks)
        toast.error(errorText(error))
      }
    },

    reorderPlaylist(fromId, toId, place) {
      const current = get().playlists
      const nextIds = reorderPlaylistIds(
        current.map((p) => p.id),
        fromId,
        toId,
        place
      )
      writePlaylistOrder(nextIds)
      set({ playlists: applyPlaylistOrder(current, nextIds) })
    },

    async removeFromHybrid(playlistId, trackIds) {
      try {
        const cached = get().tracks[playlistId]
        await window.electronAPI.hybrid.removeTracks(playlistId, trackIds)
        if (!cached) return
        const remove = new Set(trackIds)
        // Where each removed track sat, so Undo can put it back in the same place.
        const removed = cached.tracks.flatMap((track, index) => (remove.has(track.id) ? [{ track, index }] : []))
        invalidateHybrid(
          playlistId,
          cached.tracks.filter((t) => !remove.has(t.id))
        )
        if (!removed.length) return
        const name = get().playlists.find((p) => p.id === playlistId)?.name ?? t('the playlist')
        toast.undoable(
          removed.length === 1
            ? t('Removed “{title}” from {name}', { title: removed[0].track.title, name })
            : tn(removed.length, 'Removed {n} track from {name}', 'Removed {n} tracks from {name}', { name }),
          () =>
            void (async () => {
              try {
                // Ascending, so every earlier index is already back when the next one goes in.
                for (const { track, index } of removed) await window.electronAPI.hybrid.addTracks(playlistId, [track], index)
                invalidateHybrid(playlistId)
              } catch (error) {
                toast.error(errorText(error))
              }
            })()
        )
      } catch (error) {
        toast.error(errorText(error))
      }
    }
  }
})

useLibraryStore.subscribe((state, previous) => {
  if (state.view !== previous.view || state.filter !== previous.filter) writeLastView(state.view, state.filter)
})
