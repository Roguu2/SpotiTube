import type { UnifiedTrack } from './types'

export type ParsedMusicUrl =
  | { service: 'spotify'; kind: 'track' | 'playlist' | 'album'; id: string }
  | { service: 'ytmusic'; kind: 'track' | 'playlist'; id: string }

const SPOTIFY_ID = /^[A-Za-z0-9]{16,32}$/
const YOUTUBE_VIDEO_ID = /^[\w-]{11}$/
const YOUTUBE_PLAYLIST_ID = /^[\w-]{10,64}$/

/** Where the track lives outside SpotiTube; sample and radio tracks have no catalog page. */
export function trackExternalUrl(track: UnifiedTrack): string | undefined {
  if (track.providerId === 'demo' || track.source === 'radio') return undefined
  if (track.source === 'spotify') return `https://open.spotify.com/track/${encodeURIComponent(track.sourceTrackId)}`
  if (track.source === 'ytmusic') return `https://music.youtube.com/watch?v=${encodeURIComponent(track.sourceTrackId)}`
  return undefined
}

/** Recognizes Spotify and YouTube / YouTube Music track, album and playlist links (and spotify: URIs). */
export function parseMusicUrl(raw: string): ParsedMusicUrl | null {
  const text = raw.trim()
  if (!text) return null

  const uriMatch = /^spotify:(track|playlist|album):([A-Za-z0-9]{16,32})$/i.exec(text)
  if (uriMatch) {
    return {
      service: 'spotify',
      kind: uriMatch[1].toLowerCase() as 'track' | 'playlist' | 'album',
      id: uriMatch[2]
    }
  }

  let url: URL
  try {
    url = new URL(text)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null

  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  if (host === 'open.spotify.com' || host === 'play.spotify.com') {
    const segments = url.pathname.split('/').filter(Boolean)
    // Skip optional locale prefix like /intl-pl/track/<id>.
    const offset = segments[0]?.startsWith('intl-') ? 1 : 0
    const kind = segments[offset]
    const id = segments[offset + 1]
    if ((kind === 'track' || kind === 'playlist' || kind === 'album') && id && SPOTIFY_ID.test(id)) {
      return { service: 'spotify', kind, id }
    }
    return null
  }

  if (host === 'youtu.be') {
    const id = url.pathname.split('/').filter(Boolean)[0]
    if (id && YOUTUBE_VIDEO_ID.test(id)) return { service: 'ytmusic', kind: 'track', id }
    return null
  }

  if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'm.youtube.com') {
    if (url.pathname === '/playlist') {
      const list = url.searchParams.get('list')
      if (list && YOUTUBE_PLAYLIST_ID.test(list)) return { service: 'ytmusic', kind: 'playlist', id: list }
      return null
    }
    if (url.pathname === '/watch') {
      const v = url.searchParams.get('v')
      if (v && YOUTUBE_VIDEO_ID.test(v)) return { service: 'ytmusic', kind: 'track', id: v }
      const list = url.searchParams.get('list')
      if (list && YOUTUBE_PLAYLIST_ID.test(list)) return { service: 'ytmusic', kind: 'playlist', id: list }
      return null
    }
  }

  return null
}
