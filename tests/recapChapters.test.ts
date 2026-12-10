import { describe, expect, it } from 'vitest'
import type { Recap } from '@core/ipc'
import type { UnifiedTrack } from '@core/types'
import { buildChapters } from '@/components/recap/buildChapters'

const track = (id: string, title: string, artist: string, artworkUrl = `https://img/${id}.jpg`): UnifiedTrack => ({
  id,
  providerId: 'ytmusic',
  source: 'ytmusic',
  sourceTrackId: id,
  title,
  artists: [{ id: artist.toLowerCase(), name: artist }],
  durationMs: 200_000,
  artworkUrl
})

function sampleRecap(): Recap {
  const t1 = track('t1', 'Song One', 'Artist One')
  const t2 = track('t2', 'Song Two', 'Artist Two')
  const t3 = track('t3', 'Song Three', 'Artist Three')
  const t4 = track('t4', 'Song Four', 'Artist One')
  const t5 = track('t5', 'Song Five', 'Artist Four')

  return {
    year: 2026,
    minutes: 1200,
    songMinutes: 1200,
    radioMinutes: 0,
    plays: 120,
    uniqueTracks: 40,
    uniqueArtists: 15,
    topTracks: [
      { track: t1, plays: 40, minutes: 140 },
      { track: t2, plays: 25, minutes: 90 },
      { track: t3, plays: 20, minutes: 70 },
      { track: t4, plays: 18, minutes: 60 },
      { track: t5, plays: 12, minutes: 40 }
    ],
    topArtists: [
      { name: 'Artist One', plays: 58, minutes: 200, artworkUrl: t1.artworkUrl, songs: [t1, t4] },
      { name: 'Artist Two', plays: 25, minutes: 90, artworkUrl: t2.artworkUrl, songs: [t2] },
      { name: 'Artist Three', plays: 20, minutes: 70, artworkUrl: t3.artworkUrl, songs: [t3] }
    ],
    topStations: [],
    biggestDay: { date: '2026-07-14', minutes: 180 },
    longestStreak: 10,
    peakHour: 21,
    months: [80, 90, 100, 110, 120, 130, 180, 100, 90, 100, 100],
    days: Array.from({ length: 365 }, (_, i) => (i === 194 ? 180 : i < 30 ? 20 : 0)),
    hours: Array.from({ length: 24 }, (_, h) => (h === 21 ? 300 : 10)),
    firstTrack: { track: t3, at: new Date(2026, 0, 2).getTime() }
  }
}

describe('buildChapters top genre soundtrack', () => {
  it('waits while genres are loading, then plays a track from the #1 genre on chapter 10', () => {
    const recap = sampleRecap()
    const rockA = track('rock-a', 'Rock Anthem', 'Rock Band')
    const rockB = track('rock-b', 'Rock Ballad', 'Another Rock Band')

    const loadingChapters = buildChapters(recap, null, {}, null)
    const loadingVibe = loadingChapters[9]
    expect(loadingVibe.code).toBe('10')
    expect(loadingVibe.song).toBeUndefined()

    const loadedChapters = buildChapters(recap, ['rock', 'pop'], { rock: [rockA, rockB] }, null)
    const loadedVibe = loadedChapters[9]
    expect(loadedVibe.code).toBe('10')
    expect(loadedVibe.song?.id).toBe('rock-a')
    expect(loadedVibe.nextSongs?.map((t) => t.id)).toEqual(['rock-a', 'rock-b'])
    expect(loadedVibe.cover).toBe(rockA.artworkUrl)

    // Earlier chapters keep the exact same song assignment before and after genres load.
    expect(loadedChapters[0].song?.id).toBe(loadingChapters[0].song?.id)
  })

  it('avoids repeating the #1 artist quiz song when another #1 genre track is available', () => {
    const recap = sampleRecap()
    const headlinerSecond = recap.topTracks[3].track // t4, played by Guess who quiz
    const freshGenreTrack = track('genre-fresh', 'Fresh Genre Cut', 'Artist Five')

    const chapters = buildChapters(recap, ['hip hop'], { 'hip hop': [headlinerSecond, freshGenreTrack] }, null)
    expect(chapters[9].song?.id).toBe('genre-fresh')
  })

  it('falls back to a top track when no genres were detected', () => {
    const recap = sampleRecap()
    const chapters = buildChapters(recap, [], {}, null)
    expect(chapters[9].song).toBeDefined()
  })
})
