import { describe, expect, it, vi } from 'vitest'

vi.mock('../electron/main/i18n', () => ({ t: (s: string) => s }))

import { parseSpotifyEmbedHtml } from '../electron/main/providers/spotify/publicEmbed'

function wrapNextData(entity: unknown): string {
  const payload = { props: { pageProps: { state: { data: { entity } } } } }
  return `<html><head></head><body><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(payload)}</script></body></html>`
}

describe('parseSpotifyEmbedHtml', () => {
  it('parses a public Spotify playlist embed into UnifiedPlaylist + UnifiedTrack[]', () => {
    const html = wrapNextData({
      id: '37i9dQZF1DXcBWIGoYBM5M',
      name: 'Chill Mix',
      subtitle: 'Spotify',
      totalCount: 2,
      coverArt: {
        sources: [
          { url: 'https://i.scdn.co/image/small', width: 64 },
          { url: 'https://i.scdn.co/image/large', width: 640 }
        ]
      },
      trackList: [
        {
          uri: 'spotify:track:4cOdK2wGLETKBW3PvgPWqT',
          title: 'Instant Crush',
          subtitle: 'Daft Punk,\u00a0Julian Casablancas',
          duration: 337000,
          isExplicit: false
        },
        {
          uri: 'spotify:track:2takcwOaAZWiXQijPHIx7B',
          title: 'Time',
          subtitle: 'Pink Floyd',
          duration: 413000,
          isExplicit: true
        }
      ]
    })

    const resolved = parseSpotifyEmbedHtml(html, 'playlist', '37i9dQZF1DXcBWIGoYBM5M')
    expect(resolved.kind).toBe('playlist')
    if (resolved.kind !== 'playlist') return
    expect(resolved.playlist.name).toBe('Chill Mix')
    expect(resolved.playlist.artworkUrl).toBe('https://i.scdn.co/image/large')
    expect(resolved.truncated).toBe(false)
    expect(resolved.tracks).toHaveLength(2)
    expect(resolved.tracks[0].artists.map((a) => a.name)).toEqual(['Daft Punk', 'Julian Casablancas'])
    expect(resolved.tracks[1].explicit).toBe(true)
  })

  it('flags playlists truncated at the 100-track embed limit', () => {
    const trackList = Array.from({ length: 100 }, (_, i) => ({
      uri: `spotify:track:trackid${String(i).padStart(15, '0')}`,
      title: `Song ${i}`,
      subtitle: 'Artist',
      duration: 180000
    }))
    const html = wrapNextData({ name: 'Huge Playlist', totalCount: 350, trackList })
    const resolved = parseSpotifyEmbedHtml(html, 'playlist', 'huge1234567890123')
    expect(resolved.kind).toBe('playlist')
    if (resolved.kind === 'playlist') expect(resolved.truncated).toBe(true)
  })

  it('parses a public Spotify track embed', () => {
    const html = wrapNextData({
      id: '4cOdK2wGLETKBW3PvgPWqT',
      name: 'Instant Crush',
      artists: [{ name: 'Daft Punk' }, { name: 'Julian Casablancas' }],
      duration: 337000,
      coverArt: { sources: [{ url: 'https://i.scdn.co/image/cover', width: 640 }] }
    })
    const resolved = parseSpotifyEmbedHtml(html, 'track', '4cOdK2wGLETKBW3PvgPWqT')
    expect(resolved.kind).toBe('track')
    if (resolved.kind === 'track') {
      expect(resolved.track.title).toBe('Instant Crush')
      expect(resolved.track.artists.map((a) => a.name)).toEqual(['Daft Punk', 'Julian Casablancas'])
    }
  })

  it('rejects HTML without __NEXT_DATA__ or private/empty playlists', () => {
    expect(() => parseSpotifyEmbedHtml('<html></html>', 'playlist', 'abc')).toThrow()
    expect(() => parseSpotifyEmbedHtml(wrapNextData({ name: 'Empty', trackList: [] }), 'playlist', 'abc')).toThrow()
  })
})
