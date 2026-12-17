import type { AlbumRef } from '@core/ipc'
import {
  makePlaylistId,
  makeTrackId,
  type IMusicProvider,
  type UnifiedPlaylist,
  type UnifiedTrack
} from '@core/types'
import { fetchJson, HttpError } from '../../services/http'
import type { TrackMatcher } from '../../services/trackMatcher'
import type { StreamResolver } from '../../services/streamResolver'
import type { SpotifyAuth } from './SpotifyAuth'
import { t } from '../../i18n'

const API = 'https://api.spotify.com/v1'
const LIKED_SONGS_ID = 'liked'
const MAX_TRACKS_PER_PLAYLIST = 5_000

interface Paging<T> {
  items: T[]
  next: string | null
  total: number
}

interface SpotifyImage {
  url: string
  width: number | null
}

interface SpotifyTrack {
  id: string | null
  type: 'track' | 'episode'
  name: string
  duration_ms: number
  explicit: boolean
  is_local?: boolean
  artists: { id: string; name: string }[]
  album: { id: string; name: string; images: SpotifyImage[] }
  external_ids?: { isrc?: string }
}

interface SpotifyPlaylist {
  id: string
  name: string
  description: string | null
  collaborative: boolean
  owner: { id: string; display_name: string | null }
  images: SpotifyImage[] | null
  tracks?: { total: number }
  items?: { total: number }
}

/** Playlist entries are `{ track }` on the classic endpoint and `{ item }` on the newer one. */
interface PlaylistEntry {
  added_at?: string | null
  track?: SpotifyTrack | null
  item?: SpotifyTrack | null
}

interface SpotifyUser {
  id: string
  display_name: string | null
}

function largestImage(images: SpotifyImage[] | null | undefined): string | undefined {
  if (!images?.length) return undefined
  return [...images].sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0].url
}

function parseIsoDate(value: string | null | undefined): number | undefined {
  if (!value) return undefined
  const ms = Date.parse(value)
  return Number.isFinite(ms) && ms > 0 ? ms : undefined
}

function decodeDescription(html: string | null): string | undefined {
  if (!html) return undefined
  const text = html
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#x2F;/g, '/')
    .trim()
  return text || undefined
}

export class SpotifyProvider implements IMusicProvider {
  readonly id = 'spotify' as const
  readonly displayName = 'Spotify'
  private user: SpotifyUser | null = null

  constructor(
    private readonly auth: SpotifyAuth,
    private readonly matcher: TrackMatcher,
    private readonly resolver: StreamResolver
  ) {}

  isAuthenticated(): boolean {
    return this.auth.isConnected()
  }

  async getProfile(): Promise<SpotifyUser> {
    this.user ??= await this.api<SpotifyUser>('/me')
    return this.user
  }

  resetSession(): void {
    this.user = null
  }

  async getPlaylists(): Promise<UnifiedPlaylist[]> {
    const [user, liked, playlists] = await Promise.all([
      this.getProfile(),
      this.api<Paging<unknown>>('/me/tracks?limit=1'),
      this.paginate<SpotifyPlaylist>('/me/playlists?limit=50', Infinity)
    ])

    const likedPlaylist: UnifiedPlaylist = {
      id: makePlaylistId('spotify', LIKED_SONGS_ID),
      providerId: 'spotify',
      source: 'spotify',
      sourcePlaylistId: LIKED_SONGS_ID,
      name: 'Liked Songs',
      description: 'Songs you liked on Spotify',
      owner: user.display_name ?? user.id,
      trackCount: liked.total,
      editable: false
    }

    return [
      likedPlaylist,
      ...playlists.filter(Boolean).map(
        (p): UnifiedPlaylist => ({
          id: makePlaylistId('spotify', p.id),
          providerId: 'spotify',
          source: 'spotify',
          sourcePlaylistId: p.id,
          name: p.name,
          description: decodeDescription(p.description),
          owner: p.owner.display_name ?? p.owner.id,
          artworkUrl: largestImage(p.images),
          trackCount: p.items?.total ?? p.tracks?.total ?? 0,
          editable: p.owner.id === user.id || p.collaborative
        })
      )
    ]
  }

  async getPlaylistTracks(playlistId: string): Promise<UnifiedTrack[]> {
    if (playlistId === LIKED_SONGS_ID) {
      const saved = await this.paginate<{ added_at?: string | null; track: SpotifyTrack }>('/me/tracks?limit=50', MAX_TRACKS_PER_PLAYLIST)
      return this.mapEntries(saved.map((s) => ({ track: s.track, addedAt: parseIsoDate(s.added_at) })))
    }

    const id = encodeURIComponent(playlistId)
    let entries: PlaylistEntry[]
    try {
      entries = await this.paginate<PlaylistEntry>(`/playlists/${id}/tracks?limit=100`, MAX_TRACKS_PER_PLAYLIST)
    } catch (error) {
      // Spotify is migrating playlist contents to the `/items` endpoint.
      if (!(error instanceof HttpError) || ![403, 404, 410].includes(error.status)) throw error
      entries = await this.paginate<PlaylistEntry>(`/playlists/${id}/items?limit=100`, MAX_TRACKS_PER_PLAYLIST)
    }
    return this.mapEntries(entries.map((e) => ({ track: e.track ?? e.item ?? null, addedAt: parseIsoDate(e.added_at) })))
  }

  async searchTracks(query: string): Promise<UnifiedTrack[]> {
    const q = encodeURIComponent(query)
    let result: { tracks: Paging<SpotifyTrack> }
    try {
      result = await this.api(`/search?type=track&limit=20&q=${q}`)
    } catch (error) {
      // Apps in development mode are capped at a smaller page size.
      if (!(error instanceof HttpError) || error.status !== 400) throw error
      result = await this.api(`/search?type=track&limit=10&q=${q}`)
    }
    return this.mapTracks(result.tracks.items)
  }

  resolveStreamUrl(track: UnifiedTrack): Promise<string> {
    return this.matcher.resolvePlayable(track, (videoId) => this.resolver.resolve(videoId))
  }

  async getTrack(trackId: string): Promise<UnifiedTrack> {
    const raw = await this.api<SpotifyTrack>(`/tracks/${encodeURIComponent(trackId)}`)
    const mapped = this.mapTracks([raw])[0]
    if (!mapped) throw new Error(t('Track not found on Spotify'))
    return mapped
  }

  async getPlaylistWithTracks(playlistId: string): Promise<{ playlist: UnifiedPlaylist; tracks: UnifiedTrack[] }> {
    const [meta, tracks] = await Promise.all([
      this.api<SpotifyPlaylist>(`/playlists/${encodeURIComponent(playlistId)}`),
      this.getPlaylistTracks(playlistId)
    ])
    const playlist: UnifiedPlaylist = {
      id: makePlaylistId('spotify', meta.id),
      providerId: 'spotify',
      source: 'spotify',
      sourcePlaylistId: meta.id,
      name: meta.name,
      description: decodeDescription(meta.description),
      owner: meta.owner.display_name ?? meta.owner.id,
      artworkUrl: largestImage(meta.images),
      trackCount: tracks.length || meta.items?.total || meta.tracks?.total || 0,
      editable: false
    }
    return { playlist, tracks }
  }

  async getAlbumRef(albumId: string): Promise<AlbumRef> {
    const album = await this.api<{ name: string; artists: { name: string }[] }>(`/albums/${encodeURIComponent(albumId)}`)
    return { name: album.name, artist: album.artists[0]?.name }
  }

  private mapTracks(tracks: (SpotifyTrack | null | undefined)[]): UnifiedTrack[] {
    return this.mapEntries(tracks.map((track) => ({ track })))
  }

  private mapEntries(entries: { track: SpotifyTrack | null | undefined; addedAt?: number }[]): UnifiedTrack[] {
    return entries
      .filter((e): e is { track: SpotifyTrack & { id: string }; addedAt?: number } => !!e.track && e.track.type === 'track' && !!e.track.id && !e.track.is_local)
      .map(({ track: t, addedAt }) => {
        const artworkUrl = largestImage(t.album.images)
        return {
          id: makeTrackId('spotify', t.id),
          providerId: 'spotify',
          source: 'spotify',
          sourceTrackId: t.id,
          title: t.name,
          artists: t.artists.map((a) => ({ id: a.id, name: a.name })),
          album: { id: t.album.id, name: t.album.name, artworkUrl },
          durationMs: t.duration_ms,
          artworkUrl,
          isrc: t.external_ids?.isrc,
          explicit: t.explicit,
          ...(addedAt !== undefined ? { addedAt } : {})
        }
      })
  }

  /** Saves a track to (or removes it from) the user's Liked Songs. */
  async setSaved(sourceTrackId: string, saved: boolean): Promise<void> {
    const url = `${API}/me/library?${new URLSearchParams({ uris: `spotify:track:${sourceTrackId}` })}`
    const send = async (token: string): Promise<Response> =>
      fetch(url, { method: saved ? 'PUT' : 'DELETE', headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) })
    const token = await this.auth.getAccessToken()
    let response = await send(token)
    if (response.status === 401) {
      await this.auth.refresh(token)
      response = await send(await this.auth.getAccessToken())
    }
    if (response.status === 403) throw new Error(t('Reconnect Spotify in Settings to let SpotiTube save likes there'))
    if (!response.ok) throw new HttpError(response.status, url, await response.text().catch(() => ''))
  }

  /** Adds a track to the end of (or removes it from) one of the user's playlists. */
  async setInPlaylist(playlistId: string, sourceTrackId: string, present: boolean): Promise<void> {
    const uri = `spotify:track:${sourceTrackId}`
    const send = async (endpoint: 'items' | 'tracks', token: string): Promise<Response> =>
      fetch(`${API}/playlists/${encodeURIComponent(playlistId)}/${endpoint}`, {
        method: present ? 'POST' : 'DELETE',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(present ? { uris: [uri] } : endpoint === 'items' ? { items: [{ uri }] } : { tracks: [{ uri }] }),
        signal: AbortSignal.timeout(15_000)
      })
    const attempt = async (endpoint: 'items' | 'tracks'): Promise<Response> => {
      const token = await this.auth.getAccessToken()
      let response = await send(endpoint, token)
      if (response.status === 401) {
        await this.auth.refresh(token)
        response = await send(endpoint, await this.auth.getAccessToken())
      }
      return response
    }
    // Spotify is moving playlist contents from `/tracks` to `/items`; either may be the one that works.
    let response = await attempt('items')
    if ([404, 410].includes(response.status)) response = await attempt('tracks')
    if (response.status === 403) throw new Error(t('Reconnect Spotify in Settings to let SpotiTube add songs to your playlists'))
    if (!response.ok) throw new HttpError(response.status, `${API}/playlists/${playlistId}`, await response.text().catch(() => ''))
  }

  private async paginate<T>(path: string, limit: number): Promise<T[]> {
    const items: T[] = []
    let next: string | null = path
    while (next && items.length < limit) {
      const page: Paging<T> = await this.api<Paging<T>>(next)
      items.push(...page.items)
      next = page.next
    }
    return items
  }

  private async api<T>(pathOrUrl: string, allowRefresh = true): Promise<T> {
    let url: string
    if (pathOrUrl.startsWith(`${API}/`)) {
      url = pathOrUrl
    } else if (pathOrUrl.startsWith('/')) {
      url = `${API}${pathOrUrl}`
    } else {
      throw new Error('Unexpected Spotify API URL')
    }
    const token = await this.auth.getAccessToken()
    try {
      return await fetchJson<T>(url, { headers: { Authorization: `Bearer ${token}` } })
    } catch (error) {
      if (allowRefresh && error instanceof HttpError && error.status === 401) {
        await this.auth.refresh(token)
        return this.api<T>(pathOrUrl, false)
      }
      throw error
    }
  }
}
