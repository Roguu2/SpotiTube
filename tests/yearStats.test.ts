import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { UnifiedTrack } from '@core/types'

let userDataDir = ''
let mockHistory: { track: UnifiedTrack; playedAt: number }[] = []

vi.mock('electron', () => ({
  app: {
    getPath: () => userDataDir
  }
}))

vi.mock('../electron/main/services/historyStore', () => ({
  getPlays: () => mockHistory
}))

const makeTrack = (id: string, title: string, artist: string): UnifiedTrack => ({
  id,
  providerId: 'ytmusic',
  source: 'ytmusic',
  sourceTrackId: id,
  title,
  artists: [{ id: artist.toLowerCase(), name: artist }],
  durationMs: 180_000
})

describe('yearStats December cutoff', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.useFakeTimers()
    userDataDir = mkdtempSync(join(tmpdir(), 'spotitube-stats-'))
    mockHistory = []
  })

  afterEach(() => {
    vi.useRealTimers()
    rmSync(userDataDir, { recursive: true, force: true })
  })

  it('counts January through November and excludes December', async () => {
    const { isCountedForRecap } = await import('../electron/main/services/yearStats')
    expect(isCountedForRecap(new Date(2026, 0, 1, 0, 0))).toBe(true)
    expect(isCountedForRecap(new Date(2026, 5, 15, 12, 0))).toBe(true)
    expect(isCountedForRecap(new Date(2026, 10, 30, 23, 59, 59))).toBe(true)
    expect(isCountedForRecap(new Date(2026, 11, 1, 0, 0, 0))).toBe(false)
    expect(isCountedForRecap(new Date(2026, 11, 10, 16, 0, 0))).toBe(false)
    expect(isCountedForRecap(new Date(2026, 11, 31, 23, 59, 59))).toBe(false)
  })

  it('ignores listening recorded in December so the released Recap stays frozen', async () => {
    const { recordListening, getRecap, flushStats } = await import('../electron/main/services/yearStats')
    const novTrack = makeTrack('t-nov', 'Autumn Song', 'Artist A')
    const decTrack = makeTrack('t-dec', 'Holiday Song', 'Artist B')

    vi.setSystemTime(new Date(2026, 10, 20, 18, 0, 0))
    recordListening([{ track: novTrack, seconds: 180, plays: 1 }])

    vi.setSystemTime(new Date(2026, 11, 10, 18, 0, 0))
    recordListening([{ track: decTrack, seconds: 600, plays: 5 }])

    const recap = getRecap(2026)
    expect(recap).not.toBeNull()
    expect(recap?.plays).toBe(1)
    expect(recap?.minutes).toBe(3)
    expect(recap?.topTracks.map((t) => t.track.id)).toEqual(['t-nov'])
    expect(recap?.months).toHaveLength(11)
    expect(recap?.months[10]).toBe(3)

    flushStats()
  })

  it('skips December plays when seeding a year from listening history', async () => {
    const novTrack = makeTrack('h-nov', 'October Tune', 'Artist A')
    const decTrack = makeTrack('h-dec', 'December Tune', 'Artist B')
    mockHistory = [
      { track: novTrack, playedAt: new Date(2026, 9, 12, 14, 0).getTime() },
      { track: decTrack, playedAt: new Date(2026, 11, 5, 14, 0).getTime() }
    ]

    const { getRecap } = await import('../electron/main/services/yearStats')
    const recap = getRecap(2026)
    expect(recap).not.toBeNull()
    expect(recap?.plays).toBe(1)
    expect(recap?.topTracks.map((t) => t.track.id)).toEqual(['h-nov'])
  })

  it('drops any pre-existing December days from monthly totals and biggestDay', async () => {
    const statsDir = join(userDataDir, 'stats')
    mkdirSync(statsDir, { recursive: true })
    const track = makeTrack('t-1', 'Track 1', 'Artist 1')
    writeFileSync(
      join(statsDir, '2026.json'),
      JSON.stringify({
        version: 1,
        year: 2026,
        plays: 2,
        seconds: 360,
        radioSeconds: 0,
        tracks: { 't-1': { track, plays: 2, seconds: 360 } },
        artists: { 'artist 1': { name: 'Artist 1', plays: 2, seconds: 360 } },
        stations: {},
        days: { '2026-10-05': 300, '2026-12-08': 9000 },
        hours: Array.from({ length: 24 }, (_, h) => (h === 12 ? 360 : 0)),
        firstPlay: { trackId: 't-1', at: new Date(2026, 9, 5).getTime() }
      })
    )

    const { getRecap } = await import('../electron/main/services/yearStats')
    const recap = getRecap(2026)
    expect(recap?.months).toHaveLength(11)
    expect(recap?.biggestDay?.date).toBe('2026-10-05')
  })
})
