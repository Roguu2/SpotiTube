import { create } from 'zustand'
import type { PlayContext, PlaybackSession } from '@core/ipc'
import { artistLine, type PlaybackSource, type StreamCandidate, type UnifiedTrack } from '@core/types'
import { useAudioEngineStore } from './useAudioEngineStore'
import { EmbedPlaybackError } from '@/audio/YouTubeEmbedPlayer'
import { toast } from './useToastStore'
import { useSettingsStore } from './useSettingsStore'
import { useHistoryStore } from './useHistoryStore'
import { isRecapPlayback } from '@/lib/recapPlayback'

export type RepeatMode = 'off' | 'all' | 'one'
export type PlayerStatus = 'idle' | 'resolving' | 'ready' | 'error'

export type QueueContext = PlayContext

interface PlayerState {
  /** Every track known to this queue: the context's tracks plus anything queued by the user. */
  queue: UnifiedTrack[]
  /** Play order as indices into `queue`; entries after `position` are "up next". */
  order: number[]
  position: number
  /** Indices into `queue` of tracks the user queued themselves that have not played yet. */
  manual: number[]
  context: QueueContext | null
  current: UnifiedTrack | null
  source: PlaybackSource | null
  status: PlayerStatus
  error: string | null
  shuffle: boolean
  repeat: RepeatMode
  /** Where the restored track picks up when play is pressed (status `idle` after a restore). */
  resumeAt: number | null
  /** Indices into `queue` of upcoming tracks added by autoplay; they always come last. */
  autoplay: number[]
  /** The track the latest autoplay batch is based on. */
  autoplaySeed: UnifiedTrack | null
  autoplayLoading: boolean

  /** Puts back the queue from the previous run, paused, without loading any audio. */
  restoreSession(session: PlaybackSession): void
  /** Moves the restored track's start position before it has been loaded. */
  setResumeAt(seconds: number): void
  /** `startAt`: seconds into the first track (e.g. the Recap starting a song at its chorus). */
  playQueue(tracks: UnifiedTrack[], startIndex: number, context: QueueContext, options?: { startAt?: number }): Promise<void>
  /** What plays now, as a session that `returnTo` can put back (null when nothing is loaded). */
  takeSnapshot(): PlaybackSession | null
  /** Stops whatever plays and puts back a snapshot, paused; null leaves the player empty. */
  returnTo(session: PlaybackSession | null): void
  togglePlay(): Promise<void>
  /** Starts or resumes playback — including a restored track that has not been loaded yet. */
  play(): Promise<void>
  pause(): void
  /** Seeks the playing track, or moves a restored track's resume point before it is loaded. */
  seek(seconds: number): void
  /** Playhead of the current track, loaded or not. */
  currentTime(): number
  next(auto?: boolean): Promise<void>
  previous(): Promise<void>
  toggleShuffle(): void
  cycleRepeat(): void
  /** Pins a different YouTube upload as the audio for the current track (`null` = automatic). */
  setStreamOverride(candidate: StreamCandidate | null): Promise<void>
  handleEnded(): Promise<void>
  /** Keeps the current track going after a mid-playback failure (stream cut off, upload refused). */
  recoverPlayback(): Promise<void>

  /** Queues tracks to play right after the current one. */
  playNext(tracks: UnifiedTrack[]): Promise<void>
  /** Queues tracks after anything already queued, ahead of the rest of the playlist. */
  addToQueue(tracks: UnifiedTrack[]): Promise<void>
  /** Removes an upcoming entry (by position in the play order). */
  removeFromQueue(orderPosition: number): void
  /** Moves an upcoming entry to another upcoming position. */
  moveInQueue(from: number, to: number): void
  /** Clears the tracks the user queued, or everything still to come. */
  clearQueue(scope: 'queued' | 'all'): void
  /** Jumps to an upcoming entry and plays it. */
  playFromQueue(orderPosition: number): Promise<void>

  /**
   * Plays a track and keeps going with tracks similar to it, whatever the autoplay setting.
   * `quiet` skips the confirmation toast (for plays that start a radio implicitly, e.g. from search).
   */
  startRadio(track: UnifiedTrack, options?: { quiet?: boolean }): Promise<void>
  /** Turns autoplay on or off; turning it off drops the similar tracks still to come. */
  setAutoplayEnabled(enabled: boolean): Promise<void>
}

/** After this many unplayable tracks in a row, stop auto-advancing. */
const MAX_CONSECUTIVE_FAILURES = 3
const RESTART_THRESHOLD_SECONDS = 3
/** Lowest match score accepted when searching for more uploads after embeds were refused. */
const MIN_FALLBACK_SCORE = 0.7

/** Start fetching similar tracks when this many (or fewer) are left, so there is never a gap. */
const AUTOPLAY_LOOKAHEAD = 2
const AUTOPLAY_BATCH = 15
/** Recently heard tracks are not suggested again. */
const AUTOPLAY_RECENT_PLAYS = 50

/** A live station that drops is reconnected, at most this many times a minute. */
const MAX_RADIO_RECONNECTS = 3
const RADIO_RECONNECT_WINDOW_MS = 60_000

/** Uploads YouTube refused to play here (Premium-only, region, removed…), tried last from then on. */
const REFUSED_KEY = 'spotitube.refusedUploads'
const MAX_REFUSED = 500

function readRefused(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(REFUSED_KEY) ?? '[]') as unknown
    return Array.isArray(raw) ? raw.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

const refusedUploads = new Set(readRefused())

function rememberRefused(videoId: string): void {
  refusedUploads.delete(videoId)
  refusedUploads.add(videoId)
  try {
    localStorage.setItem(REFUSED_KEY, JSON.stringify([...refusedUploads].slice(-MAX_REFUSED)))
  } catch {
    // Only an optimisation: the refused upload would just be tried (and skipped) again.
  }
}

/** Uploads known to be refused go last, keeping the rest in their order. */
function refusedLast(candidates: StreamCandidate[]): StreamCandidate[] {
  return [...candidates.filter((c) => !refusedUploads.has(c.videoId)), ...candidates.filter((c) => refusedUploads.has(c.videoId))]
}

let playToken = 0
let consecutiveFailures = 0
let recovering = false
/** Bumped whenever a new queue replaces the old one, so late autoplay results are dropped. */
let queueGeneration = 0
/** "Start radio" keeps extending even when the autoplay setting is off. */
let radioActive = false
let lastAutoplaySeedId: string | null = null
let autoplayInFlight: Promise<boolean> | null = null
let endOfTrackGuard: (() => boolean) | null = null
let radioReconnects: { trackId: string; at: number[] } = { trackId: '', at: [] }

/** Whether a dropped station may be reconnected once more (and counts the attempt). */
function mayReconnect(trackId: string): boolean {
  const now = Date.now()
  if (radioReconnects.trackId !== trackId) radioReconnects = { trackId, at: [] }
  radioReconnects.at = radioReconnects.at.filter((t) => now - t < RADIO_RECONNECT_WINDOW_MS)
  if (radioReconnects.at.length >= MAX_RADIO_RECONNECTS) return false
  radioReconnects.at.push(now)
  return true
}

/** Lets another feature stop playback when a track ends instead of advancing (returns true to stop). */
export function registerEndOfTrackGuard(guard: () => boolean): void {
  endOfTrackGuard = guard
}

/** Same song, different upload ("Official Video", "Remastered" …) — compared loosely. */
function songKey(track: UnifiedTrack): string {
  const title = track.title
    .toLowerCase()
    .replace(/[([{].*?[)\]}]/g, ' ')
    .replace(/\b(official|video|audio|lyrics?|visualizer|remaster(ed)?|hd|4k)\b/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
  return `${title}|${(track.artists[0]?.name ?? '').toLowerCase()}`
}

function shuffleInPlace<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[items[i], items[j]] = [items[j], items[i]]
  }
  return items
}

function shuffled(length: number, first: number): number[] {
  return [first, ...shuffleInPlace(Array.from({ length }, (_, i) => i).filter((i) => i !== first))]
}

/** Restores playlist order for unplayed tracks: those after `anchor` first, then the ones before it. */
function unshuffled(indices: number[], anchor: number): number[] {
  const sorted = [...indices].sort((a, b) => a - b)
  return [...sorted.filter((i) => i > anchor), ...sorted.filter((i) => i < anchor)]
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function updateMediaSession(track: UnifiedTrack | null): void {
  if (!('mediaSession' in navigator)) return
  if (!track) {
    navigator.mediaSession.metadata = null
    return
  }
  navigator.mediaSession.metadata = new MediaMetadata({
    title: track.title,
    artist: artistLine(track),
    album: track.album?.name ?? '',
    artwork: track.artworkUrl ? [{ src: track.artworkUrl, sizes: '512x512' }] : []
  })
}

export const usePlayerStore = create<PlayerState>((set, get) => {
  const currentIndex = (): number => get().order[get().position] ?? -1

  /** Warms the matcher, resolver and proxy for the upcoming track. */
  const prefetchNext = (): void => {
    const { order, position, queue, repeat } = get()
    const nextPosition = position + 1 < order.length ? position + 1 : repeat === 'all' ? 0 : -1
    const track = nextPosition >= 0 ? queue[order[nextPosition]] : undefined
    if (track) void window.electronAPI.stream.getPlaybackSource(track).catch(() => undefined)
  }

  /**
   * Plays a track through YouTube's official player, walking through alternative
   * uploads when one refuses to play in other apps (or has been removed).
   */
  const playEmbedded = async (track: UnifiedTrack, source: PlaybackSource, token: number, startAt?: number): Promise<void> => {
    const engine = useAudioEngineStore.getState()
    const tried = new Set<string>()
    const listed = [source.candidate, ...source.alternatives].filter((c): c is StreamCandidate => !!c)
    // A version you pinned yourself is always tried first, even if it failed before.
    let queue = source.isOverride ? listed : refusedLast(listed)
    let lastError: unknown = new Error('No YouTube upload available for this track')
    let fetchedMore = false
    let refused = 0

    while (true) {
      for (const candidate of queue) {
        if (tried.has(candidate.videoId) || token !== playToken) continue
        tried.add(candidate.videoId)
        try {
          await engine.loadTrack(track.id, { kind: 'youtube', videoId: candidate.videoId }, { startAt })
          if (token === playToken) {
            set({
              source: {
                ...source,
                mode: 'embed',
                candidate,
                alternatives: queue.filter((c) => c.videoId !== candidate.videoId)
              }
            })
            if (refused > 0) toast.info(`“${track.title}” wouldn't play in that version — playing another one`)
          }
          return
        } catch (error) {
          lastError = error
          if (!(error instanceof EmbedPlaybackError) || !error.tryAnotherUpload) throw error
          rememberRefused(candidate.videoId)
          refused++
        }
      }
      // Every known upload refused; look further once (strong matches only, never a manual pin).
      if (fetchedMore || source.isOverride || token !== playToken) throw lastError
      fetchedMore = true
      const more = await window.electronAPI.stream.getCandidates(track)
      queue = refusedLast(more.filter((c) => c.score >= MIN_FALLBACK_SCORE && !tried.has(c.videoId)))
      if (!queue.length) throw lastError
    }
  }

  // The Recap's clips are single songs it changes itself: nothing similar should queue up behind them.
  const autoplayAllowed = (): boolean =>
    !isRecapPlayback() && get().repeat === 'off' && (radioActive || (useSettingsStore.getState().settings?.autoplay ?? true))

  /**
   * Appends tracks similar to the last one in the queue once the queue is nearly
   * done. The user's queue always comes first: autoplay only ever adds to the end.
   * Resolves `true` when something was added.
   */
  const extendWithSimilar = (force = false): Promise<boolean> => {
    if (autoplayInFlight) return autoplayInFlight
    const { order, position, queue, current } = get()
    if (!current || !autoplayAllowed()) return Promise.resolve(false)
    if (!force && order.length - position - 1 > AUTOPLAY_LOOKAHEAD) return Promise.resolve(false)

    const seed = queue[order[order.length - 1]]
    if (seed?.source === 'radio') return Promise.resolve(false)
    // One batch per seed: a radio that yields nothing new must not be refetched in a loop.
    if (!seed || seed.id === lastAutoplaySeedId) return Promise.resolve(false)
    lastAutoplaySeedId = seed.id

    const generation = queueGeneration
    set({ autoplayLoading: true })
    autoplayInFlight = window.electronAPI.library
      .getSimilar(seed)
      .then((similar) => {
        if (generation !== queueGeneration || !autoplayAllowed()) return false
        const state = get()
        const known = new Set([
          ...state.queue.map(songKey),
          ...useHistoryStore.getState().plays.slice(0, AUTOPLAY_RECENT_PLAYS).map((p) => songKey(p.track))
        ])
        const fresh: UnifiedTrack[] = []
        for (const track of similar) {
          const key = songKey(track)
          if (known.has(key)) continue
          known.add(key)
          fresh.push(track)
          if (fresh.length === AUTOPLAY_BATCH) break
        }
        if (!fresh.length) return false
        const indices = fresh.map((_, i) => state.queue.length + i)
        set({
          queue: [...state.queue, ...fresh],
          order: [...state.order, ...(state.shuffle ? shuffleInPlace([...indices]) : indices)],
          autoplay: [...state.autoplay, ...indices],
          autoplaySeed: seed
        })
        return true
      })
      .catch((error: unknown) => {
        console.error('Autoplay failed:', error)
        return false
      })
      .finally(() => {
        autoplayInFlight = null
        set({ autoplayLoading: false })
      })
    return autoplayInFlight
  }

  const start = async (position: number, startAt?: number): Promise<void> => {
    const { queue, order } = get()
    const track = queue[order[position]]
    if (!track) return
    const live = track.source === 'radio'
    // A live station has no timeline to resume in.
    if (live) startAt = undefined

    const token = ++playToken
    // A queued track that starts playing is no longer "queued". The arrays are replaced only when
    // they change: a new queue reference makes the session saver write the whole queue to disk.
    const playing = order[position]
    const manual = get().manual.includes(playing) ? get().manual.filter((index) => index !== playing) : get().manual
    const fromAutoplay = get().autoplay.includes(playing)
    const autoplay = fromAutoplay ? get().autoplay.filter((index) => index !== playing) : get().autoplay
    const seed = get().autoplaySeed
    set({
      position,
      manual,
      autoplay,
      current: track,
      status: 'resolving',
      error: null,
      source: null,
      resumeAt: null,
      // Tracks picked by autoplay are "playing from" the radio, not the original playlist.
      ...(fromAutoplay && seed && !radioActive ? { context: { label: `Autoplay · similar to ${seed.title}` } } : {})
    })
    updateMediaSession(track)

    try {
      const source = await window.electronAPI.stream.getPlaybackSource(track)
      if (token !== playToken) return
      set({ source })
      if (source.mode === 'embed') {
        await playEmbedded(track, source, token, startAt)
      } else {
        try {
          await useAudioEngineStore.getState().loadTrack(track.id, { kind: 'url', url: source.url as string }, { startAt })
        } catch (error) {
          // A direct stream that fails to start can still play through the official player.
          if (source.mode !== 'stream' || !source.candidate || token !== playToken) throw error
          await playEmbedded(track, { ...source, mode: 'embed' }, token, startAt)
        }
      }
      if (token !== playToken) return
      set({ status: 'ready' })
      consecutiveFailures = 0
      if (source.mode === 'synthetic') toast.info(`No match found for “${track.title}” — playing a synthesized preview`)
      if (live) return
      prefetchNext()
      void extendWithSimilar()
    } catch (error) {
      if (token !== playToken) return
      const message = errorText(error)
      set({ status: 'error', error: message })
      consecutiveFailures++
      toast.error(`Can't play “${track.title}”: ${message}`)
      if (consecutiveFailures < MAX_CONSECUTIVE_FAILURES && position + 1 < get().order.length) {
        await get().next(true)
      }
    }
  }

  return {
    queue: [],
    order: [],
    position: 0,
    manual: [],
    context: null,
    current: null,
    source: null,
    status: 'idle',
    error: null,
    shuffle: false,
    repeat: 'off',
    resumeAt: null,
    autoplay: [],
    autoplaySeed: null,
    autoplayLoading: false,

    restoreSession(session) {
      const current = session.queue[session.order[session.position]]
      if (!current) return
      set({
        queue: session.queue,
        order: session.order,
        position: session.position,
        manual: session.manual,
        context: session.context,
        shuffle: session.shuffle,
        repeat: session.repeat,
        current,
        source: null,
        status: 'idle',
        error: null,
        resumeAt: session.currentTime,
        autoplay: [],
        autoplaySeed: null
      })
      queueGeneration++
      radioActive = false
      lastAutoplaySeedId = null
      updateMediaSession(current)
    },

    setResumeAt(seconds) {
      if (get().status === 'idle' && get().current) set({ resumeAt: Math.max(0, seconds) })
    },

    async playQueue(tracks, startIndex, context, options) {
      if (!tracks.length) return
      const index = Math.min(Math.max(0, startIndex), tracks.length - 1)
      const order = get().shuffle ? shuffled(tracks.length, index) : tracks.map((_, i) => i)
      consecutiveFailures = 0
      queueGeneration++
      radioActive = false
      lastAutoplaySeedId = null
      set({ queue: tracks, order, manual: [], autoplay: [], autoplaySeed: null, context })
      await start(get().shuffle ? 0 : index, options?.startAt)
    },

    takeSnapshot() {
      const { queue, order, position, manual, context, shuffle, repeat, current } = get()
      if (!current || !order.length) return null
      return { queue, order, position, manual, context, shuffle, repeat, currentTime: get().currentTime(), savedAt: Date.now() }
    },

    returnTo(session) {
      // Anything still starting belongs to what's being left.
      playToken++
      useAudioEngineStore.getState().stop()
      if (session) {
        get().restoreSession(session)
        return
      }
      queueGeneration++
      radioActive = false
      lastAutoplaySeedId = null
      set({
        queue: [],
        order: [],
        position: 0,
        manual: [],
        context: null,
        current: null,
        source: null,
        status: 'idle',
        error: null,
        resumeAt: null,
        autoplay: [],
        autoplaySeed: null
      })
      updateMediaSession(null)
    },

    async play() {
      const { current, status } = get()
      if (!current) return
      if (status === 'idle' || status === 'error') {
        await start(get().position, get().resumeAt ?? undefined)
        return
      }
      await useAudioEngineStore.getState().play()
    },

    pause() {
      if (get().status === 'ready') useAudioEngineStore.getState().pause()
    },

    seek(seconds) {
      if (get().status === 'idle' && get().current) get().setResumeAt(seconds)
      else useAudioEngineStore.getState().seek(seconds)
    },

    currentTime() {
      const { status, current, resumeAt } = get()
      if (status === 'idle' && current) return resumeAt ?? 0
      return useAudioEngineStore.getState().transport.currentTime
    },

    async togglePlay() {
      const { current, status } = get()
      if (!current) return
      if (status === 'error' || status === 'idle') {
        // `idle` with a track means a restored session that has not been loaded yet.
        await start(get().position, get().resumeAt ?? undefined)
        return
      }
      await useAudioEngineStore.getState().toggle()
    },

    async next(auto = false) {
      const { order, position, repeat } = get()
      if (!order.length) return
      if (position + 1 < order.length) {
        await start(position + 1)
      } else if (repeat === 'off' && (await extendWithSimilar(true)) && get().position === position) {
        // The queue ran out: keep going with similar tracks.
        await start(position + 1)
      } else if (repeat === 'all' || !auto) {
        // Manual "next" on the last track wraps; automatic advance only wraps with repeat-all.
        if (repeat === 'all' || order.length > 1) await start(0)
      } else {
        useAudioEngineStore.getState().pause()
      }
    },

    async previous() {
      const engine = useAudioEngineStore.getState()
      // A live station can't rewind: previous always means the previous station.
      if (get().current?.source === 'radio') {
        if (get().position > 0) await start(get().position - 1)
        return
      }
      if (engine.transport.currentTime > RESTART_THRESHOLD_SECONDS || get().position === 0) {
        engine.seek(0)
        return
      }
      await start(get().position - 1)
    },

    toggleShuffle() {
      const { shuffle, order, position, manual, autoplay } = get()
      // History and tracks the user queued keep their place. The rest of the playlist and the
      // autoplay picks reorder separately, so autoplay still only starts once the playlist is done.
      const head = order.slice(0, position + 1)
      const upcoming = order.slice(position + 1)
      const queued = upcoming.filter((i) => manual.includes(i))
      const suggested = upcoming.filter((i) => autoplay.includes(i))
      const rest = upcoming.filter((i) => !manual.includes(i) && !autoplay.includes(i))
      const reordered = shuffle ? unshuffled(rest, currentIndex()) : shuffleInPlace([...rest])
      // Autoplay picks are appended in the order they were suggested, i.e. by queue index.
      const picks = shuffle ? [...suggested].sort((a, b) => a - b) : shuffleInPlace([...suggested])
      set({ shuffle: !shuffle, order: [...head, ...queued, ...reordered, ...picks] })
    },

    cycleRepeat() {
      const next: Record<RepeatMode, RepeatMode> = { off: 'all', all: 'one', one: 'off' }
      set({ repeat: next[get().repeat] })
      void extendWithSimilar()
    },

    async setStreamOverride(candidate) {
      const track = get().current
      if (!track) return
      await window.electronAPI.stream.setOverride(track, candidate)
      // Keep the listening position when swapping to a different rendition.
      const at = useAudioEngineStore.getState().transport.currentTime
      await start(get().position, at)
    },

    async handleEnded() {
      // e.g. a sleep timer set to "end of this track".
      if (endOfTrackGuard?.()) {
        useAudioEngineStore.getState().pause()
        return
      }
      const current = get().current
      // A station only "ends" when it drops: reconnect rather than move on.
      if (current?.source === 'radio' && mayReconnect(current.id)) {
        await start(get().position)
        return
      }
      if (get().repeat === 'one') {
        const engine = useAudioEngineStore.getState()
        engine.seek(0)
        await engine.play()
        return
      }
      await get().next(true)
    },

    async recoverPlayback() {
      const { current: track, source, status } = get()
      if (!track || !source || status !== 'ready' || recovering) return
      recovering = true
      const token = playToken
      const engine = useAudioEngineStore.getState()
      const at = engine.transport.currentTime
      try {
        if (track.source === 'radio') {
          if (!mayReconnect(track.id)) throw new Error(engine.transport.error ?? 'The station keeps dropping')
          toast.info(`Reconnecting to “${track.title}”…`)
          await start(get().position)
        } else if (engine.backend === 'dsp' && source.mode === 'stream' && source.candidate) {
          // The direct stream died mid-song: continue at the same spot in the official player.
          toast.info('Stream interrupted — continuing with the YouTube player')
          await playEmbedded(track, { ...source, mode: 'embed' }, token, at)
        } else if (engine.backend === 'embed') {
          // The current upload failed after starting: move on to the next one.
          await playEmbedded(track, { ...source, candidate: undefined }, token, at)
        } else {
          throw new Error(engine.transport.error ?? 'Playback failed')
        }
      } catch (error) {
        if (token !== playToken) return
        set({ status: 'error', error: errorText(error) })
        toast.error(`Can't continue “${track.title}”: ${errorText(error)}`)
        if (get().position + 1 < get().order.length) await get().next(true)
      } finally {
        recovering = false
      }
    },

    async playNext(tracks) {
      if (!tracks.length) return
      if (!get().current) {
        await get().playQueue(tracks, 0, { label: 'Queue' })
        return
      }
      insertIntoQueue(tracks, get().position + 1)
      toast.success(tracks.length === 1 ? `“${tracks[0].title}” plays next` : `${tracks.length} tracks play next`)
    },

    async addToQueue(tracks) {
      if (!tracks.length) return
      if (!get().current) {
        await get().playQueue(tracks, 0, { label: 'Queue' })
        return
      }
      // After the last track the user queued, ahead of the rest of the playlist.
      const { order, position, manual } = get()
      let at = position + 1
      for (let p = position + 1; p < order.length; p++) {
        if (manual.includes(order[p])) at = p + 1
      }
      insertIntoQueue(tracks, at)
      toast.success(tracks.length === 1 ? `Added “${tracks[0].title}” to the queue` : `Added ${tracks.length} tracks to the queue`)
    },

    removeFromQueue(orderPosition) {
      const { order, position, manual, autoplay, queue } = get()
      if (orderPosition <= position || orderPosition >= order.length) return
      const removed = order[orderPosition]
      const restore = snapshotQueue()
      set({
        order: order.filter((_, p) => p !== orderPosition),
        manual: manual.filter((i) => i !== removed),
        autoplay: autoplay.filter((i) => i !== removed)
      })
      toast.undoable(`Removed “${queue[removed]?.title ?? 'track'}” from the queue`, restore)
    },

    moveInQueue(from, to) {
      const { order, position } = get()
      // Only upcoming entries can move, and only among upcoming positions.
      if (from <= position || from >= order.length || from === to) return
      const target = Math.min(Math.max(to, position + 1), order.length - 1)
      const next = [...order]
      const [entry] = next.splice(from, 1)
      next.splice(target, 0, entry)
      set({ order: next })
    },

    clearQueue(scope) {
      const { order, position, manual } = get()
      if (order.length <= position + 1) return
      const restore = snapshotQueue()
      if (scope === 'all') {
        set({ order: order.slice(0, position + 1), manual: [], autoplay: [] })
      } else {
        const head = order.slice(0, position + 1)
        const rest = order.slice(position + 1).filter((i) => !manual.includes(i))
        set({ order: [...head, ...rest], manual: [] })
      }
      toast.undoable(scope === 'all' ? 'Cleared the queue' : 'Cleared your queued tracks', restore)
    },

    async playFromQueue(orderPosition) {
      if (orderPosition <= get().position || orderPosition >= get().order.length) return
      consecutiveFailures = 0
      await start(orderPosition)
    },

    async startRadio(track, options) {
      if (track.source === 'radio') {
        await get().playQueue([track], 0, { label: `Live radio · ${track.title}` })
        return
      }
      await get().playQueue([track], 0, { label: `Radio · ${track.title}` })
      radioActive = true
      const extended = await extendWithSimilar(true)
      if (options?.quiet) return
      if (extended) toast.success(`Radio started from “${track.title}”`)
      else toast.error(`Couldn't find tracks similar to “${track.title}”`)
    },

    async setAutoplayEnabled(enabled) {
      await useSettingsStore.getState().update({ autoplay: enabled })
      if (enabled) {
        lastAutoplaySeedId = null
        void extendWithSimilar()
        return
      }
      // Off means nothing similar plays: drop the suggestions still to come.
      const { order, position, autoplay } = get()
      set({
        order: [...order.slice(0, position + 1), ...order.slice(position + 1).filter((i) => !autoplay.includes(i))],
        autoplay: []
      })
    }
  }

  /**
   * Captures what's up next and returns a function that puts it back. Undo applies only while
   * the same track is still playing at the same spot; after that the old order no longer fits.
   */
  function snapshotQueue(): () => void {
    const { order, manual, autoplay, position, queue } = get()
    const playing = order[position]
    return () => {
      const now = get()
      const sameQueue = now.queue.length >= queue.length && now.queue[queue.length - 1] === queue[queue.length - 1]
      if (!sameQueue || now.position !== position || now.order[now.position] !== playing) {
        toast.info('The queue has moved on since then')
        return
      }
      // Anything queued since the snapshot stays, after the restored entries.
      const known = new Set(order)
      const added = now.order.slice(position + 1).filter((i) => !known.has(i))
      const fresh = new Set(added)
      set({
        order: [...order, ...added],
        manual: [...manual, ...now.manual.filter((i) => fresh.has(i))],
        autoplay: [...autoplay, ...now.autoplay.filter((i) => fresh.has(i))]
      })
      prefetchNext()
    }
  }

  function insertIntoQueue(tracks: UnifiedTrack[], at: number): void {
    const { queue, order, manual } = get()
    const indices = tracks.map((_, i) => queue.length + i)
    set({
      queue: [...queue, ...tracks],
      order: [...order.slice(0, at), ...indices, ...order.slice(at)],
      manual: [...manual, ...indices]
    })
    prefetchNext()
  }
})
