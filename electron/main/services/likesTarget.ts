import Store from 'electron-store'
import { parsePlaylistId, type UnifiedTrack } from '@core/types'
import type { SpotifyProvider } from '../providers/spotify/SpotifyProvider'
import type { YouTubeMusicProvider } from '../providers/ytmusic/YouTubeMusicProvider'
import type { YouTubeClient } from './youtube'
import type { TrackMatcher } from './trackMatcher'
import { getSettings, getStreamOverride } from './store'
import { t } from '../i18n'

/** Spotify's Liked Songs and YouTube Music's Liked Music, as their playlist ids. */
const SPOTIFY_LIKED = 'liked'
const YT_LIKED = 'LM'
/** How long a service playlist's contents are trusted before they are read again. */
const CACHE_MS = 2 * 60_000

/**
 * Where hearts go, from the `likesPlaylistId` setting:
 * - `own`: a SpotiTube playlist (stored in SpotiTube, synced like any other)
 * - `service-likes`: the account's own likes (Spotify Liked Songs / YouTube Music Liked Music)
 * - `spotify` / `ytmusic`: one of the account's playlists
 */
export type LikesTarget =
  | { kind: 'own'; id: string }
  | { kind: 'service-likes'; service: 'spotify' | 'ytmusic' }
  | { kind: 'spotify'; playlistId: string }
  | { kind: 'ytmusic'; playlistId: string }

/** The target the setting names, or null for the built-in Liked songs. */
export function likesTarget(): LikesTarget | null {
  const value = getSettings().likesPlaylistId
  if (!value) return null
  // Before 0.20 the setting held a bare SpotiTube playlist id.
  if (!value.includes(':')) return { kind: 'own', id: value }
  try {
    const { providerId, sourcePlaylistId } = parsePlaylistId(value)
    if (providerId === 'hybrid') return { kind: 'own', id: sourcePlaylistId }
    if (providerId === 'spotify') {
      return sourcePlaylistId === SPOTIFY_LIKED ? { kind: 'service-likes', service: 'spotify' } : { kind: 'spotify', playlistId: sourcePlaylistId }
    }
    if (providerId === 'ytmusic') {
      return sourcePlaylistId === YT_LIKED ? { kind: 'service-likes', service: 'ytmusic' } : { kind: 'ytmusic', playlistId: sourcePlaylistId }
    }
  } catch {
    // An id from a future version: fall back to Liked songs.
  }
  return null
}

interface ExtrasState {
  /** Per target: hearted tracks whose id differs from the copy in the service's playlist (a Spotify song in a YouTube playlist). */
  extras: Record<string, string[]>
}

const extrasStore = new Store<ExtrasState>({ name: 'likes', accessPropertiesByDotNotation: false, defaults: { extras: {} } })

interface Deps {
  spotify: SpotifyProvider
  ytmusic: YouTubeMusicProvider
  youtube: YouTubeClient
  matcher: TrackMatcher
}

/**
 * Hearts that go into a Spotify or YouTube Music playlist (or the account's own likes):
 * which tracks count as hearted, and putting a track in or taking it out.
 */
export class ServiceLikes {
  private cache = new Map<string, { ids: Set<string>; at: number }>()

  constructor(private readonly deps: Deps) {}

  /** Whether a heart on `track` can go into `target`; if not, it goes to Liked songs instead. */
  canHold(target: LikesTarget, track: UnifiedTrack): boolean {
    if (track.providerId === 'demo' || track.source === 'radio') return false
    switch (target.kind) {
      case 'own':
        return true
      case 'service-likes':
        return target.service === 'spotify'
          ? track.source === 'spotify' && this.deps.spotify.isAuthenticated()
          : track.source === 'ytmusic' && this.deps.youtube.hasCookie()
      case 'spotify':
        return track.source === 'spotify' && this.deps.spotify.isAuthenticated()
      case 'ytmusic':
        // Any song with a YouTube upload fits; Spotify songs are matched to one.
        return this.deps.youtube.hasCookie()
    }
  }

  /** Ids of the hearted tracks in a service target. */
  async ids(target: LikesTarget): Promise<string[]> {
    if (target.kind === 'own') return []
    const key = keyOf(target)
    const extras = extrasStore.get('extras')[key] ?? []
    try {
      return [...(await this.contents(target)), ...extras]
    } catch {
      return extras
    }
  }

  /** Puts the track into (or takes it out of) a service target. */
  async set(target: LikesTarget, track: UnifiedTrack, on: boolean): Promise<void> {
    const key = keyOf(target)
    if (target.kind === 'spotify') {
      await this.deps.spotify.setInPlaylist(target.playlistId, track.sourceTrackId, on)
    } else if (target.kind === 'ytmusic') {
      const videoId = await this.videoIdOf(track)
      if (!videoId) throw new Error(t("couldn't find this song on YouTube"))
      const yt = await this.deps.youtube.getAuthenticated()
      await yt.actions.execute('/browse/edit_playlist', {
        playlistId: target.playlistId,
        actions: [on ? { action: 'ACTION_ADD_VIDEO', addedVideoId: videoId } : { action: 'ACTION_REMOVE_VIDEO_BY_VIDEO_ID', removedVideoId: videoId }],
        client: 'YTMUSIC'
      })
      // A song from Spotify lands there as a YouTube upload with another id: remember it was hearted.
      if (track.source !== 'ytmusic') this.setExtra(key, track.id, on)
    }
    // Service likes are saved by the caller (as every heart is); only the cached contents change here.
    const cached = this.cache.get(key)
    if (cached) {
      if (on) cached.ids.add(track.id)
      else cached.ids.delete(track.id)
    }
  }

  private async contents(target: Exclude<LikesTarget, { kind: 'own' }>): Promise<Set<string>> {
    const key = keyOf(target)
    const cached = this.cache.get(key)
    if (cached && Date.now() - cached.at < CACHE_MS) return cached.ids
    const tracks =
      target.kind === 'service-likes'
        ? target.service === 'spotify'
          ? this.deps.spotify.isAuthenticated()
            ? await this.deps.spotify.getPlaylistTracks(SPOTIFY_LIKED)
            : []
          : this.deps.youtube.hasCookie()
            ? await this.deps.ytmusic.getPlaylistTracks(YT_LIKED)
            : []
        : target.kind === 'spotify'
          ? await this.deps.spotify.getPlaylistTracks(target.playlistId)
          : await this.deps.ytmusic.getPlaylistTracks(target.playlistId)
    const ids = new Set(tracks.map((t) => t.id))
    this.cache.set(key, { ids, at: Date.now() })
    return ids
  }

  private setExtra(key: string, trackId: string, on: boolean): void {
    const extras = { ...extrasStore.get('extras') }
    const list = (extras[key] ?? []).filter((id) => id !== trackId)
    extras[key] = on ? [trackId, ...list] : list
    extrasStore.set('extras', extras)
  }

  /** The YouTube upload a track plays as, matching one if it isn't known yet. */
  private async videoIdOf(track: UnifiedTrack): Promise<string | undefined> {
    const known =
      getStreamOverride(track.id)?.videoId ??
      (track.source === 'ytmusic' ? track.sourceTrackId : undefined) ??
      track.streamVideoId ??
      this.deps.matcher.peek(track.id)?.videoId
    if (known) return known
    try {
      return (await this.deps.matcher.acceptable(track))[0]?.videoId
    } catch {
      return undefined
    }
  }
}

function keyOf(target: LikesTarget): string {
  switch (target.kind) {
    case 'own':
      return `hybrid:${target.id}`
    case 'service-likes':
      return `${target.service}:likes`
    default:
      return `${target.kind}:${target.playlistId}`
  }
}
