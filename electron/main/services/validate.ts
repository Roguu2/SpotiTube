import type { ProviderId, SourceId, StreamCandidate, UnifiedAlbum, UnifiedArtist, UnifiedTrack } from '@core/types'

/**
 * Checks for data that arrives from the renderer (or was saved from it), so
 * only well-formed values are acted on or written to disk.
 */

/** Every provider id the main process knows (mirrors `ProviderId` in src/core/types.ts). */
export const PROVIDER_IDS: readonly ProviderId[] = ['spotify', 'ytmusic', 'hybrid', 'demo', 'radio']
const SOURCE_IDS: readonly SourceId[] = ['spotify', 'ytmusic', 'hybrid', 'local', 'radio']

export function isProviderId(value: unknown): value is ProviderId {
  return typeof value === 'string' && (PROVIDER_IDS as readonly string[]).includes(value)
}

/** Throws a readable error for anything but a known provider id (`__proto__` included). */
export function requireProviderId(value: unknown): ProviderId {
  if (!isProviderId(value)) throw new Error(`Unknown provider "${String(value).slice(0, 40)}"`)
  return value
}

export function isSourceId(value: unknown): value is SourceId {
  return typeof value === 'string' && (SOURCE_IDS as readonly string[]).includes(value)
}

const isOptional = (value: unknown, type: 'string' | 'boolean'): boolean => value === undefined || typeof value === type

function isArtist(value: unknown): value is UnifiedArtist {
  const artist = value as Partial<UnifiedArtist> | null
  return !!artist && typeof artist === 'object' && typeof artist.name === 'string' && isOptional(artist.id, 'string')
}

function isAlbum(value: unknown): value is UnifiedAlbum {
  const album = value as Partial<UnifiedAlbum> | null
  return (
    !!album &&
    typeof album === 'object' &&
    typeof album.name === 'string' &&
    isOptional(album.id, 'string') &&
    isOptional(album.artworkUrl, 'string')
  )
}

/** A well-formed {@link UnifiedTrack}: every required field present with the right type, optional ones checked when set. */
export function isTrack(value: unknown): value is UnifiedTrack {
  const track = value as Partial<UnifiedTrack> | null
  return (
    !!track &&
    typeof track === 'object' &&
    typeof track.id === 'string' &&
    isProviderId(track.providerId) &&
    isSourceId(track.source) &&
    typeof track.sourceTrackId === 'string' &&
    typeof track.title === 'string' &&
    Array.isArray(track.artists) &&
    track.artists.every(isArtist) &&
    (track.album === undefined || isAlbum(track.album)) &&
    typeof track.durationMs === 'number' &&
    Number.isFinite(track.durationMs) &&
    isOptional(track.artworkUrl, 'string') &&
    isOptional(track.isrc, 'string') &&
    isOptional(track.explicit, 'boolean') &&
    isOptional(track.streamVideoId, 'string') &&
    (track.addedAt === undefined || (typeof track.addedAt === 'number' && Number.isFinite(track.addedAt)))
  )
}

/**
 * A copy of a valid track with only the fields a {@link UnifiedTrack} has, so
 * nothing else the renderer attached ends up in saved playlists or history.
 */
export function cleanTrack(track: UnifiedTrack): UnifiedTrack {
  const clean: UnifiedTrack = {
    id: track.id,
    providerId: track.providerId,
    source: track.source,
    sourceTrackId: track.sourceTrackId,
    title: track.title,
    artists: track.artists.map((artist) => ({ id: artist.id ?? artist.name, name: artist.name })),
    durationMs: track.durationMs
  }
  if (track.album) {
    clean.album = { id: track.album.id ?? track.album.name, name: track.album.name }
    if (track.album.artworkUrl !== undefined) clean.album.artworkUrl = track.album.artworkUrl
  }
  if (track.artworkUrl !== undefined) clean.artworkUrl = track.artworkUrl
  if (track.isrc !== undefined) clean.isrc = track.isrc
  if (track.explicit !== undefined) clean.explicit = track.explicit
  if (track.streamVideoId !== undefined) clean.streamVideoId = track.streamVideoId
  if (track.addedAt !== undefined) clean.addedAt = track.addedAt
  return clean
}

/** Validates and cleans a track from the renderer; throws on anything malformed. */
export function requireValidTrack(value: unknown): UnifiedTrack {
  if (!isTrack(value)) throw new TypeError('Invalid track payload')
  return cleanTrack(value)
}

const VIDEO_ID = /^[\w-]{1,64}$/

/** Validates and copies a {@link StreamCandidate} from the renderer without extra fields. */
export function requireValidStreamCandidate(value: unknown): StreamCandidate {
  const c = value as Partial<StreamCandidate> | null
  if (
    !c ||
    typeof c !== 'object' ||
    typeof c.videoId !== 'string' ||
    !VIDEO_ID.test(c.videoId) ||
    typeof c.title !== 'string' ||
    !Array.isArray(c.artists) ||
    !c.artists.every((a) => typeof a === 'string') ||
    typeof c.durationMs !== 'number' ||
    !Number.isFinite(c.durationMs) ||
    !isOptional(c.artworkUrl, 'string') ||
    (c.kind !== 'song' && c.kind !== 'video') ||
    typeof c.score !== 'number' ||
    !Number.isFinite(c.score)
  ) {
    throw new TypeError('Invalid stream candidate')
  }
  const clean: StreamCandidate = {
    videoId: c.videoId,
    title: c.title,
    artists: [...c.artists],
    durationMs: c.durationMs,
    kind: c.kind,
    score: c.score
  }
  if (c.artworkUrl !== undefined) clean.artworkUrl = c.artworkUrl
  return clean
}
