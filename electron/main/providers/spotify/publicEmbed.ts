import type { ResolvedLink } from '@core/ipc'
import { makePlaylistId, makeTrackId, type UnifiedPlaylist, type UnifiedTrack } from '@core/types'
import { t } from '../../i18n'

const EMBED_BASE = 'https://open.spotify.com/embed'
const EMBED_LIMIT = 100
const NEXT_DATA = /<script\s+id="__NEXT_DATA__"\s+type="application\/json"[^>]*>([\s\S]*?)<\/script>/i

interface EmbedImage {
  url?: string
  width?: number
  maxWidth?: number
}

interface EmbedTrackItem {
  uri?: string
  uid?: string
  title?: string
  subtitle?: string
  duration?: number
  isExplicit?: boolean
}

interface EmbedEntity {
  id?: string
  name?: string
  title?: string
  subtitle?: string
  description?: string
  duration?: number
  isExplicit?: boolean
  totalCount?: number
  artists?: { name?: string; uri?: string }[]
  coverArt?: { sources?: EmbedImage[] }
  visualIdentity?: { image?: EmbedImage[] }
  trackList?: EmbedTrackItem[]
}

function bestImage(entity: EmbedEntity): string | undefined {
  const list = entity.coverArt?.sources ?? entity.visualIdentity?.image
  if (!Array.isArray(list) || !list.length) return undefined
  const valid = list.filter((img): img is EmbedImage & { url: string } => typeof img.url === 'string' && img.url.startsWith('https://'))
  if (!valid.length) return undefined
  return [...valid].sort((a, b) => (b.width ?? b.maxWidth ?? 0) - (a.width ?? a.maxWidth ?? 0))[0].url
}

function splitArtists(subtitle: string | undefined): { id: string; name: string }[] {
  if (!subtitle) return []
  return subtitle
    .replace(/\u00a0/g, ' ')
    .split(/,\s*/)
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => ({ id: name, name }))
}

function trackIdFromUri(uri: string | undefined, fallback: string): string {
  const match = /spotify:track:([A-Za-z0-9]+)/i.exec(uri ?? '')
  return match ? match[1] : fallback
}

function mapEmbedTrackList(
  items: EmbedTrackItem[],
  albumName: string | undefined,
  artworkUrl: string | undefined
): UnifiedTrack[] {
  const tracks: UnifiedTrack[] = []
  for (let i = 0; i < items.length; i++) {
    const item = items[i]
    const title = item.title?.trim()
    if (!title) continue
    const sourceTrackId = trackIdFromUri(item.uri, item.uid?.trim() || `embed-${i}`)
    tracks.push({
      id: makeTrackId('spotify', sourceTrackId),
      providerId: 'spotify',
      source: 'spotify',
      sourceTrackId,
      title,
      artists: splitArtists(item.subtitle),
      ...(albumName ? { album: { id: albumName, name: albumName, artworkUrl } } : {}),
      durationMs: typeof item.duration === 'number' && Number.isFinite(item.duration) ? Math.max(0, item.duration) : 0,
      artworkUrl,
      explicit: item.isExplicit === true
    })
  }
  return tracks
}

/**
 * Extracts public track, album or playlist metadata from Spotify's public embed
 * HTML (`__NEXT_DATA__`), so users can import public Spotify links without
 * setting up a Spotify Developer app or signing in.
 */
export function parseSpotifyEmbedHtml(
  html: string,
  kind: 'track' | 'playlist' | 'album',
  id: string
): ResolvedLink {
  const match = NEXT_DATA.exec(html)
  if (!match) throw new Error(t('Could not read that Spotify link — make sure the playlist is public'))

  let parsed: { props?: { pageProps?: { state?: { data?: { entity?: EmbedEntity } } } } }
  try {
    parsed = JSON.parse(match[1]) as typeof parsed
  } catch {
    throw new Error(t('Could not read that Spotify link — make sure the playlist is public'))
  }

  const entity = parsed?.props?.pageProps?.state?.data?.entity
  const name = (entity?.name ?? entity?.title)?.trim()
  if (!entity || !name) {
    throw new Error(t('That Spotify playlist or track was not found (it may be private)'))
  }

  const artworkUrl = bestImage(entity)

  if (kind === 'track') {
    const artists =
      Array.isArray(entity.artists) && entity.artists.length
        ? entity.artists
            .map((a) => a.name?.trim())
            .filter((n): n is string => !!n)
            .map((n) => ({ id: n, name: n }))
        : splitArtists(entity.subtitle)
    const sourceTrackId = entity.id?.trim() || id
    return {
      kind: 'track',
      track: {
        id: makeTrackId('spotify', sourceTrackId),
        providerId: 'spotify',
        source: 'spotify',
        sourceTrackId,
        title: name,
        artists,
        durationMs: typeof entity.duration === 'number' && Number.isFinite(entity.duration) ? Math.max(0, entity.duration) : 0,
        artworkUrl,
        explicit: entity.isExplicit === true
      }
    }
  }

  if (kind === 'album') {
    const artist = entity.artists?.[0]?.name?.trim() || splitArtists(entity.subtitle)[0]?.name
    const tracks = Array.isArray(entity.trackList) ? mapEmbedTrackList(entity.trackList, name, artworkUrl) : []
    return {
      kind: 'album',
      ref: { name, ...(artist ? { artist } : {}) },
      ...(tracks.length
        ? {
            playlist: {
              id: makePlaylistId('spotify', id),
              providerId: 'spotify',
              source: 'spotify',
              sourcePlaylistId: id,
              name,
              owner: artist,
              artworkUrl,
              trackCount: tracks.length,
              editable: false
            },
            tracks
          }
        : {})
    }
  }

  const tracks = Array.isArray(entity.trackList) ? mapEmbedTrackList(entity.trackList, undefined, artworkUrl) : []
  if (!tracks.length) {
    throw new Error(t('That Spotify playlist is empty or private'))
  }
  const truncated =
    (typeof entity.totalCount === 'number' && entity.totalCount > tracks.length) || tracks.length >= EMBED_LIMIT
  const playlist: UnifiedPlaylist = {
    id: makePlaylistId('spotify', id),
    providerId: 'spotify',
    source: 'spotify',
    sourcePlaylistId: id,
    name,
    description: entity.description?.trim() || undefined,
    owner: entity.subtitle?.trim() || undefined,
    artworkUrl,
    trackCount: tracks.length,
    editable: false
  }
  return { kind: 'playlist', playlist, tracks, truncated }
}

/** Fetches a public Spotify embed page without requiring an API key or account. */
export async function fetchSpotifyPublicEmbed(
  kind: 'track' | 'playlist' | 'album',
  id: string
): Promise<ResolvedLink> {
  const response = await fetch(`${EMBED_BASE}/${kind}/${encodeURIComponent(id)}`, {
    headers: {
      Accept: 'text/html,application/xhtml+xml',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
    },
    signal: AbortSignal.timeout(15_000)
  })
  if (response.status === 404) {
    throw new Error(t('That Spotify playlist or track was not found (it may be private)'))
  }
  if (!response.ok) {
    throw new Error(t('Spotify returned HTTP {status}', { status: response.status }))
  }
  const html = await response.text()
  return parseSpotifyEmbedHtml(html, kind, id)
}
