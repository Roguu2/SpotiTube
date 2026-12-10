import { describe, expect, it } from 'vitest'
import { parseMusicUrl, trackExternalUrl } from '@core/url'
import type { UnifiedTrack } from '@core/types'

const sample = (overrides: Partial<UnifiedTrack> = {}): UnifiedTrack => ({
  id: 'spotify:123',
  providerId: 'spotify',
  source: 'spotify',
  sourceTrackId: '123',
  title: 'Test',
  artists: [{ id: 'a1', name: 'Artist' }],
  durationMs: 180_000,
  ...overrides
})

describe('url helpers', () => {
  it('builds external URLs for Spotify and YouTube Music tracks and skips demo/radio', () => {
    expect(trackExternalUrl(sample())).toBe('https://open.spotify.com/track/123')
    expect(trackExternalUrl(sample({ source: 'ytmusic', providerId: 'ytmusic', sourceTrackId: 'dQw4w9WgXcQ' }))).toBe(
      'https://music.youtube.com/watch?v=dQw4w9WgXcQ'
    )
    expect(trackExternalUrl(sample({ providerId: 'demo' }))).toBeUndefined()
    expect(trackExternalUrl(sample({ source: 'radio', providerId: 'radio' }))).toBeUndefined()
  })

  it('parses Spotify track, playlist, album URLs and URIs', () => {
    expect(parseMusicUrl('https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT?si=abc')).toEqual({
      service: 'spotify',
      kind: 'track',
      id: '4cOdK2wGLETKBW3PvgPWqT'
    })
    expect(parseMusicUrl('https://open.spotify.com/intl-pl/playlist/37i9dQZF1DXcBWIGoYBM5M')).toEqual({
      service: 'spotify',
      kind: 'playlist',
      id: '37i9dQZF1DXcBWIGoYBM5M'
    })
    expect(parseMusicUrl('https://open.spotify.com/album/4m2880jivSbbyEGAKfITCa')).toEqual({
      service: 'spotify',
      kind: 'album',
      id: '4m2880jivSbbyEGAKfITCa'
    })
    expect(parseMusicUrl('spotify:track:4cOdK2wGLETKBW3PvgPWqT')).toEqual({
      service: 'spotify',
      kind: 'track',
      id: '4cOdK2wGLETKBW3PvgPWqT'
    })
  })

  it('parses YouTube / YouTube Music watch, youtu.be and playlist URLs', () => {
    expect(parseMusicUrl('https://music.youtube.com/watch?v=dQw4w9WgXcQ&si=xyz')).toEqual({
      service: 'ytmusic',
      kind: 'track',
      id: 'dQw4w9WgXcQ'
    })
    expect(parseMusicUrl('https://youtu.be/dQw4w9WgXcQ?t=42')).toEqual({
      service: 'ytmusic',
      kind: 'track',
      id: 'dQw4w9WgXcQ'
    })
    expect(parseMusicUrl('https://music.youtube.com/playlist?list=PL1234567890abcdef')).toEqual({
      service: 'ytmusic',
      kind: 'playlist',
      id: 'PL1234567890abcdef'
    })
  })

  it('returns null for normal search queries and unsupported URLs', () => {
    expect(parseMusicUrl('Daft Punk Instant Crush')).toBeNull()
    expect(parseMusicUrl('https://example.com/track/1234567890123456')).toBeNull()
    expect(parseMusicUrl('javascript:alert(1)')).toBeNull()
  })
})
