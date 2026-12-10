import { describe, expect, it, vi } from 'vitest'
import type { StreamCandidate, UnifiedTrack } from '@core/types'

vi.mock('../electron/main/i18n', () => ({ t: (s: string) => s }))
vi.mock('../electron/main/services/youtube', () => ({ bestThumbnail: () => undefined, ytNodes: () => ({}) }))

import { isAutoAcceptable, scoreCandidate } from '../electron/main/services/trackMatcher'

function makeTrack(overrides: Partial<UnifiedTrack> = {}): UnifiedTrack {
  return {
    id: 'spotify:1',
    providerId: 'spotify',
    source: 'spotify',
    sourceTrackId: '1',
    title: 'Falling Down Again',
    artists: [{ id: 'a1', name: 'Example Artist' }],
    durationMs: 210_000,
    ...overrides
  }
}

function makeCandidate(overrides: Partial<Omit<StreamCandidate, 'score'>> = {}): Omit<StreamCandidate, 'score'> {
  return {
    videoId: 'vid12345678',
    title: 'Falling Down Again',
    artists: ['Example Artist'],
    durationMs: 211_000,
    kind: 'song',
    ...overrides
  }
}

describe('trackMatcher', () => {
  it('accepts an exact song match with high score', () => {
    const track = makeTrack()
    const candidate = makeCandidate()
    expect(isAutoAcceptable(track, candidate)).toBe(true)
    expect(scoreCandidate(track, candidate)).toBeGreaterThan(0.95)
  })

  it('rejects unrelated songs by the same artist', () => {
    const track = makeTrack({ title: 'Falling Down Again' })
    const candidate = makeCandidate({ title: 'KUJO BEAT DOWN' })
    expect(isAutoAcceptable(track, candidate)).toBe(false)
  })

  it('rejects unrequested alternate renditions (live, remix, slowed, cover)', () => {
    const track = makeTrack({ title: 'Midnight City' })
    for (const bad of ['Midnight City (Live)', 'Midnight City (Slowed + Reverb)', 'Midnight City Remix', 'Midnight City Cover']) {
      expect(isAutoAcceptable(track, makeCandidate({ title: bad }))).toBe(false)
    }
    // Requested live version is allowed.
    expect(
      isAutoAcceptable(
        makeTrack({ title: 'Midnight City (Live)' }),
        makeCandidate({ title: 'Midnight City (Live at Red Rocks)' })
      )
    ).toBe(true)
  })

  it('accepts YouTube video uploads prefixed with "Artist - Title"', () => {
    const track = makeTrack({ title: 'Midnight City', artists: [{ id: '1', name: 'M83' }] })
    const video = makeCandidate({
      title: 'M83 - Midnight City (Official Video)',
      artists: ['M83'],
      kind: 'video'
    })
    expect(isAutoAcceptable(track, video)).toBe(true)
  })

  it('rejects candidates whose duration drifts beyond tolerance', () => {
    const track = makeTrack({ durationMs: 200_000 })
    expect(isAutoAcceptable(track, makeCandidate({ durationMs: 300_000 }))).toBe(false)
    expect(isAutoAcceptable(track, makeCandidate({ durationMs: 215_000 }))).toBe(true)
  })

  it('ranks official songs ahead of videos when otherwise equal', () => {
    const track = makeTrack({ durationMs: 210_000 })
    const songScore = scoreCandidate(track, makeCandidate({ kind: 'song', durationMs: 220_000 }))
    const videoScore = scoreCandidate(track, makeCandidate({ kind: 'video', durationMs: 220_000 }))
    expect(songScore).toBeGreaterThan(videoScore)
  })
})
