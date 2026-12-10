import { describe, expect, it } from 'vitest'
import {
  cleanTrack,
  isProviderId,
  isTrack,
  requireProviderId,
  requireValidStreamCandidate,
  requireValidTrack
} from '../electron/main/services/validate'

const sampleTrack = {
  id: 'spotify:abc123',
  providerId: 'spotify' as const,
  source: 'spotify' as const,
  sourceTrackId: 'abc123',
  title: 'Instant Crush',
  artists: [{ id: 'a1', name: 'Daft Punk' }],
  album: { id: 'al1', name: 'Random Access Memories', artworkUrl: 'https://img.example/cover.jpg' },
  durationMs: 337_000,
  artworkUrl: 'https://img.example/cover.jpg',
  isrc: 'USQX91300108',
  explicit: false
}

describe('validate', () => {
  it('accepts known provider ids and rejects prototype keys', () => {
    expect(isProviderId('spotify')).toBe(true)
    expect(isProviderId('ytmusic')).toBe(true)
    expect(isProviderId('__proto__')).toBe(false)
    expect(isProviderId('constructor')).toBe(false)
    expect(() => requireProviderId('__proto__')).toThrow()
  })

  it('validates tracks and strips unexpected fields', () => {
    const dirty = { ...sampleTrack, injected: 'bad', extraNested: { a: 1 } }
    expect(isTrack(dirty)).toBe(true)
    const clean = requireValidTrack(dirty)
    expect(clean).toEqual(sampleTrack)
    expect('injected' in clean).toBe(false)
    expect(cleanTrack(sampleTrack).artists).toEqual([{ id: 'a1', name: 'Daft Punk' }])
  })

  it('rejects malformed tracks', () => {
    expect(isTrack(null)).toBe(false)
    expect(isTrack({ ...sampleTrack, durationMs: NaN })).toBe(false)
    expect(isTrack({ ...sampleTrack, providerId: 'unknown' })).toBe(false)
    expect(() => requireValidTrack({ ...sampleTrack, title: 123 })).toThrow(TypeError)
  })

  it('validates and cleans stream candidates', () => {
    const valid = {
      videoId: 'a5uQMwRMHcs',
      title: 'Instant Crush',
      artists: ['Daft Punk'],
      durationMs: 337_000,
      artworkUrl: 'https://img.example/1.jpg',
      kind: 'song' as const,
      score: 0.98,
      extra: 'drop-me'
    }
    const cleaned = requireValidStreamCandidate(valid)
    expect(cleaned).toEqual({
      videoId: 'a5uQMwRMHcs',
      title: 'Instant Crush',
      artists: ['Daft Punk'],
      durationMs: 337_000,
      artworkUrl: 'https://img.example/1.jpg',
      kind: 'song',
      score: 0.98
    })
    expect('extra' in cleaned).toBe(false)
  })

  it('rejects malformed stream candidates and unsafe videoIds', () => {
    const base = {
      videoId: 'a5uQMwRMHcs',
      title: 'Instant Crush',
      artists: ['Daft Punk'],
      durationMs: 337_000,
      kind: 'song',
      score: 0.9
    }
    expect(() => requireValidStreamCandidate({ ...base, videoId: '../etc/passwd' })).toThrow(TypeError)
    expect(() => requireValidStreamCandidate({ ...base, videoId: '' })).toThrow(TypeError)
    expect(() => requireValidStreamCandidate({ ...base, kind: 'podcast' })).toThrow(TypeError)
    expect(() => requireValidStreamCandidate({ ...base, score: Infinity })).toThrow(TypeError)
    expect(() => requireValidStreamCandidate({ ...base, artists: [123] })).toThrow(TypeError)
  })
})
