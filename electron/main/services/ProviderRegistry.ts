import type {
  AlbumPage,
  AlbumRef,
  ArtistPage,
  ArtistRef,
  AuthStatus,
  DiscoverCategory,
  LibrarySnapshot,
  ProviderStatus,
  ResolvedLink,
  SearchResults
} from '@core/ipc'
import { parseMusicUrl } from '@core/url'
import {
  parsePlaylistId,
  type IMusicProvider,
  type PlaybackSource,
  type ProviderId,
  type StreamCandidate,
  type UnifiedPlaylist,
  type UnifiedTrack
} from '@core/types'
import type { SpotifyProvider } from '../providers/spotify/SpotifyProvider'
import { fetchSpotifyPublicEmbed } from '../providers/spotify/publicEmbed'
import type { YouTubeMusicProvider } from '../providers/ytmusic/YouTubeMusicProvider'
import type { DemoProvider } from '../providers/demo/DemoProvider'
import type { HybridProvider } from '../providers/hybrid/HybridProvider'
import type { TrackMatcher } from './trackMatcher'
import type { StreamResolver } from './streamResolver'
import type { StreamProxy } from './streamProxy'
import { errorMessage, withTimeout } from './http'
import { requireProviderId } from './validate'
import {
  getCachedPlaylists,
  getProfileName,
  getSettings,
  getStreamOverride,
  setCachedPlaylists,
  setStreamOverride
} from './store'
import { broadcastRadioTitle, resolveStreamUrl as resolveRadioStream } from './radio'
import { t } from '../i18n'

/** Uploads handed to the renderer as embed fallbacks. */
const MAX_CANDIDATES = 6
/** Uploads tried for a direct stream before giving up on it. */
const MAX_STREAM_ATTEMPTS = 3
/** Upper bound per remote provider so a dead socket never stalls the whole library. */
const PROVIDER_LOAD_TIMEOUT_MS = 20_000

interface Providers {
  spotify: SpotifyProvider
  ytmusic: YouTubeMusicProvider
  hybrid: HybridProvider
  demo: DemoProvider
}

/** Routes library, search and playback requests to the provider that owns each item. */
export class ProviderRegistry {
  /** YouTube Music playlist ids the library leaves out (twins of SpotiTube playlists). */
  private hiddenPlaylists: () => Set<string> = () => new Set()

  hidePlaylists(source: () => Set<string>): void {
    this.hiddenPlaylists = source
  }

  constructor(
    private readonly providers: Providers,
    private readonly matcher: TrackMatcher,
    private readonly resolver: StreamResolver,
    private readonly proxy: StreamProxy
  ) {}

  provider(id: ProviderId): IMusicProvider {
    // Ids reach here from the renderer (playlist id prefixes, tracks), so only known ones are looked up.
    const known = requireProviderId(id)
    if (known === 'radio') throw new Error(t('Radio stations are not part of a music library'))
    return this.providers[known]
  }

  /** Fast local snapshot: own playlists plus the last cached lists for connected accounts. */
  async getCachedLibrary(): Promise<LibrarySnapshot> {
    const { showDemoContent } = getSettings()
    const cached = async (
      providerId: 'spotify' | 'ytmusic',
      provider: SpotifyProvider | YouTubeMusicProvider
    ): Promise<{ playlists: UnifiedPlaylist[]; status: ProviderStatus }> => {
      if (!provider.isAuthenticated()) {
        const playlists = showDemoContent ? await this.providers.demo.getPlaylists(providerId) : []
        return { playlists, status: { providerId, authenticated: false, showingDemo: showDemoContent } }
      }
      return {
        playlists: getCachedPlaylists(providerId),
        status: { providerId, authenticated: true, showingDemo: false }
      }
    }

    const [hybrid, spotify, ytmusic] = await Promise.all([
      this.providers.hybrid.getPlaylists(),
      cached('spotify', this.providers.spotify),
      cached('ytmusic', this.providers.ytmusic)
    ])

    return {
      playlists: [...hybrid, ...spotify.playlists, ...ytmusic.playlists.filter((p) => !this.hiddenPlaylists().has(p.sourcePlaylistId))],
      providers: [
        { providerId: 'hybrid', authenticated: true, showingDemo: false },
        spotify.status,
        ytmusic.status
      ]
    }
  }

  async getLibrary(): Promise<LibrarySnapshot> {
    const { showDemoContent } = getSettings()
    const load = async (
      providerId: 'spotify' | 'ytmusic',
      provider: SpotifyProvider | YouTubeMusicProvider
    ): Promise<{ playlists: UnifiedPlaylist[]; status: ProviderStatus }> => {
      if (!provider.isAuthenticated()) {
        const playlists = showDemoContent ? await this.providers.demo.getPlaylists(providerId) : []
        return { playlists, status: { providerId, authenticated: false, showingDemo: showDemoContent } }
      }
      const serviceName = providerId === 'spotify' ? 'Spotify' : 'YouTube Music'
      try {
        const playlists = await withTimeout(
          provider.getPlaylists(),
          PROVIDER_LOAD_TIMEOUT_MS,
          t('{service} did not respond in time', { service: serviceName })
        )
        setCachedPlaylists(providerId, playlists)
        return {
          playlists,
          status: { providerId, authenticated: true, showingDemo: false }
        }
      } catch (error) {
        const stillConnected = provider.isAuthenticated()
        // Keep the last known playlists when a refresh fails transiently instead of wiping the sidebar.
        const fallback = stillConnected
          ? getCachedPlaylists(providerId)
          : showDemoContent
            ? await this.providers.demo.getPlaylists(providerId)
            : []
        return {
          playlists: fallback,
          status: {
            providerId,
            authenticated: stillConnected,
            showingDemo: !stillConnected && showDemoContent,
            error: errorMessage(error)
          }
        }
      }
    }

    const [hybrid, spotify, ytmusic] = await Promise.all([
      this.providers.hybrid.getPlaylists(),
      load('spotify', this.providers.spotify),
      load('ytmusic', this.providers.ytmusic)
    ])

    return {
      // Twins of SpotiTube playlists kept in the YouTube Music account show up once, as the SpotiTube playlist.
      playlists: [...hybrid, ...spotify.playlists, ...ytmusic.playlists.filter((p) => !this.hiddenPlaylists().has(p.sourcePlaylistId))],
      providers: [
        { providerId: 'hybrid', authenticated: true, showingDemo: false },
        spotify.status,
        ytmusic.status
      ]
    }
  }

  getPlaylistTracks(playlistId: string): Promise<UnifiedTrack[]> {
    const { providerId, sourcePlaylistId } = parsePlaylistId(playlistId)
    return this.provider(providerId).getPlaylistTracks(sourcePlaylistId)
  }

  async search(query: string): Promise<SearchResults> {
    const q = query.trim()
    if (!q) return { spotify: [], ytmusic: [], errors: {} }

    const errors: SearchResults['errors'] = {}
    const { spotify, ytmusic, demo } = this.providers
    // A catalog hidden in Settings isn't searched at all.
    const { searchSources } = getSettings()
    const none = Promise.resolve<UnifiedTrack[]>([])

    // YouTube Music search is public; Spotify search needs a connected account.
    const spotifySearch =
      searchSources === 'ytmusic' ? none : spotify.isAuthenticated() ? spotify.searchTracks(q) : demo.searchTracks(q, 'spotify')

    const [spotifyResults, ytResults] = await Promise.all([
      spotifySearch.catch((error: unknown) => {
        errors.spotify = errorMessage(error)
        return []
      }),
      (searchSources === 'spotify' ? none : ytmusic.searchTracks(q)).catch(async (error: unknown) => {
        errors.ytmusic = errorMessage(error)
        return demo.searchTracks(q, 'ytmusic')
      })
    ])

    return { spotify: spotifyResults, ytmusic: ytResults, errors }
  }

  async openUrl(rawUrl: string): Promise<ResolvedLink> {
    const parsed = parseMusicUrl(rawUrl)
    if (!parsed) throw new Error(t('Unrecognized Spotify or YouTube link'))

    if (parsed.service === 'ytmusic') {
      if (parsed.kind === 'track') {
        return { kind: 'track', track: await this.providers.ytmusic.getTrack(parsed.id) }
      }
      const { playlist, tracks } = await this.providers.ytmusic.getPlaylistWithTracks(parsed.id)
      return { kind: 'playlist', playlist, tracks }
    }

    if (this.providers.spotify.isAuthenticated()) {
      try {
        if (parsed.kind === 'track') {
          return { kind: 'track', track: await this.providers.spotify.getTrack(parsed.id) }
        }
        if (parsed.kind === 'album') {
          return { kind: 'album', ref: await this.providers.spotify.getAlbumRef(parsed.id) }
        }
        const { playlist, tracks } = await this.providers.spotify.getPlaylistWithTracks(parsed.id)
        return { kind: 'playlist', playlist, tracks }
      } catch {
        // Fall back to Spotify's public embed (e.g. for playlists Spotify's dev-mode API blocks).
      }
    }

    return fetchSpotifyPublicEmbed(parsed.kind, parsed.id)
  }

  /**
   * Decides how a track plays:
   * 1. Find the YouTube upload(s) for it (manual override → own video id → auto-match).
   * 2. If YouTube serves complete direct streams, proxy one into the DSP chain (`stream`).
   * 3. Otherwise use YouTube's official embedded player (`embed`) — complete playback,
   *    no DSP. Direct streams are only served for ~1 minute without a proof-of-origin
   *    token, which SpotiTube does not attempt to generate.
   * 4. With no match at all, fall back to a synthesized preview (`synthetic`) if enabled.
   */
  async getPlaybackSource(track: UnifiedTrack): Promise<PlaybackSource> {
    if (track.source === 'radio') {
      // Live: resolved on every connection, with the station's song titles passed on as they change.
      const url = this.proxy.registerLive(
        track.id,
        () => resolveRadioStream(track.sourceTrackId),
        (title) => broadcastRadioTitle(track.id, title)
      )
      return { mode: 'stream', url, alternatives: [], isOverride: false }
    }
    if (track.source === 'local') {
      const upstream = await this.provider(track.providerId).resolveStreamUrl(track)
      const url = this.proxy.register(track.id, () => this.provider(track.providerId).resolveStreamUrl(track), upstream)
      return { mode: 'stream', url, alternatives: [], isOverride: false }
    }

    const override = getStreamOverride(track.id)
    let candidates: StreamCandidate[]
    try {
      candidates = override ? [override] : await this.youtubeCandidates(track)
    } catch (error) {
      return this.synthetic(track, error)
    }

    const stream = await this.tryDirectStream(track, candidates)
    if (stream) {
      const alternatives = candidates.filter((c) => c.videoId !== stream.candidate.videoId)
      return { mode: 'stream', url: stream.url, candidate: stream.candidate, alternatives, isOverride: !!override }
    }

    const [candidate, ...alternatives] = candidates
    return { mode: 'embed', candidate, alternatives, isOverride: !!override }
  }

  private async youtubeCandidates(track: UnifiedTrack): Promise<StreamCandidate[]> {
    if (track.streamVideoId) {
      return [
        {
          videoId: track.streamVideoId,
          title: track.title,
          artists: track.artists.map((a) => a.name),
          durationMs: track.durationMs,
          artworkUrl: track.artworkUrl,
          kind: 'song',
          score: 1
        }
      ]
    }
    return (await this.matcher.acceptable(track)).slice(0, MAX_CANDIDATES)
  }

  /** Proxies a direct stream when YouTube hands out complete ones; `null` means "use the embed". */
  private async tryDirectStream(
    track: UnifiedTrack,
    candidates: StreamCandidate[]
  ): Promise<{ url: string; candidate: StreamCandidate } | null> {
    if (this.resolver.isKnownBlocked()) return null

    for (const candidate of candidates.slice(0, MAX_STREAM_ATTEMPTS)) {
      let upstream: string
      try {
        upstream = await this.resolver.resolve(candidate.videoId)
      } catch {
        continue
      }
      try {
        if (!(await this.resolver.hasFullAccess(upstream))) return null
      } catch {
        // The access probe itself failed (network); let the embed handle playback.
        return null
      }
      this.matcher.markPlayable(track.id, candidate)
      const url = this.proxy.register(
        track.id,
        (force) => this.resolver.resolve(candidate.videoId, force),
        upstream
      )
      return { url, candidate }
    }
    return null
  }

  private synthetic(track: UnifiedTrack, cause: unknown): PlaybackSource {
    if (!getSettings().syntheticFallback) throw cause
    const synthetic = `synth:${track.id}`
    const url = this.proxy.register(track.id, async () => synthetic, synthetic)
    return { mode: 'synthetic', url, alternatives: [], isOverride: false }
  }

  /**
   * Tracks similar to `track`, from YouTube Music's radio for it. Non-YouTube
   * tracks (Spotify, demo, hybrid) use the upload they are matched to.
   */
  /** Albums and artists come from YouTube Music for every source, since that's where everything plays. */
  getAlbum(ref: AlbumRef): Promise<AlbumPage> {
    return this.providers.ytmusic.getAlbum(ref)
  }

  getArtist(ref: ArtistRef): Promise<ArtistPage> {
    return this.providers.ytmusic.getArtist(ref)
  }

  getDiscoverCategories(): Promise<DiscoverCategory[]> {
    return this.providers.ytmusic.getDiscoverCategories()
  }

  getDiscoverPlaylists(categoryId: string): Promise<UnifiedPlaylist[]> {
    return this.providers.ytmusic.getDiscoverPlaylists(categoryId)
  }

  async getSimilar(track: UnifiedTrack): Promise<UnifiedTrack[]> {
    if (track.source === 'radio') throw new Error(t('Radio stations have no similar tracks'))
    const override = getStreamOverride(track.id)
    const seed =
      override?.videoId ??
      track.streamVideoId ??
      this.matcher.peek(track.id)?.videoId ??
      (await this.matcher.acceptable(track))[0]?.videoId
    if (!seed) throw new Error(t('No YouTube Music match to base a radio on for “{title}”', { title: track.title }))
    return this.providers.ytmusic.getRadio(seed)
  }

  async getCandidates(track: UnifiedTrack, query?: string): Promise<StreamCandidate[]> {
    if (track.source === 'radio') return []
    return this.matcher.candidates(track, query)
  }

  setOverride(track: UnifiedTrack, candidate: StreamCandidate | null): void {
    setStreamOverride(track.id, candidate)
  }

  async getAuthStatus(): Promise<AuthStatus> {
    return {
      spotify: {
        connected: this.providers.spotify.isAuthenticated(),
        displayName: getProfileName('spotify'),
        clientIdConfigured: getSettings().spotifyClientId.length > 0
      },
      ytmusic: {
        connected: this.providers.ytmusic.isAuthenticated(),
        displayName: getProfileName('ytmusic')
      }
    }
  }

}
