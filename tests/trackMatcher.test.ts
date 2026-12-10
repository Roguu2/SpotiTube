import { describe, expect, it, vi } from 'vitest'
import type { StreamCandidate, UnifiedTrack } from '@core/types'

vi.mock('electron-store', () => ({
  default: class MockStore {
    private data: Record<string, unknown> = { entries: {} }
    get(key: string) {
      return this.data[key]
    }
    set(key: string, value: unknown) {
      this.data[key] = value
    }
  }
}))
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

  it('ranks official songs ahead of videos even on exact matches', () => {
    const track = makeTrack()
    const songScore = scoreCandidate(track, makeCandidate({ kind: 'song' }))
    const videoScore = scoreCandidate(track, makeCandidate({ kind: 'video' }))
    expect(songScore).toBe(1)
    expect(videoScore).toBe(0.95)
    expect(songScore).toBeGreaterThan(videoScore)
  })

  it('matches titles composed of noise words (e.g. "Radio Video") without collapsing to empty', () => {
    const track = makeTrack({ title: 'Radio Video', artists: [{ id: '1', name: 'System Of A Down' }] })
    const candidate = makeCandidate({ title: 'Radio/Video', artists: ['System Of A Down'] })
    expect(isAutoAcceptable(track, candidate)).toBe(true)
  })

  it('keeps meaningful dash subtitles while still stripping remaster/edit suffixes', () => {
    const allegro = makeTrack({ title: 'Symphony No. 5 - Allegro', artists: [{ id: '1', name: 'Beethoven' }] })
    const adagio = makeCandidate({ title: 'Symphony No. 5 - Adagio', artists: ['Beethoven'] })
    expect(scoreCandidate(allegro, adagio)).toBeLessThan(scoreCandidate(allegro, makeCandidate({ title: 'Symphony No. 5 - Allegro', artists: ['Beethoven'] })))

    const remaster = makeTrack({ title: 'Bohemian Rhapsody - Remastered 2011', artists: [{ id: '1', name: 'Queen' }] })
    expect(isAutoAcceptable(remaster, makeCandidate({ title: 'Bohemian Rhapsody', artists: ['Queen'] }))).toBe(true)
  })

  it('uses whole-word artist matching so short artist names do not falsely match substrings', () => {
    const track = makeTrack({ title: 'Stars', artists: [{ id: '1', name: 'Jo' }] })
    const wrongArtist = makeCandidate({ title: 'Stars', artists: ['Johnny Cash'] })
    const rightArtist = makeCandidate({ title: 'Stars', artists: ['Jo'] })
    expect(scoreCandidate(track, rightArtist)).toBeGreaterThan(scoreCandidate(track, wrongArtist))
  })
})
