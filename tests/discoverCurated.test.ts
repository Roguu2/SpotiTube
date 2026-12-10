import { describe, expect, it } from 'vitest'
import type { DiscoverCategory } from '@core/ipc'
import { pl } from '@core/i18n/pl'
import { curateDiscover, timeOfDayBucket } from '@/lib/discoverCurated'

const cat = (id: string, title: string, group: 'mood' | 'genre'): DiscoverCategory => ({ id, title, group })

describe('discoverCurated', () => {
  const sample: DiscoverCategory[] = [
    cat('g1', 'Carnatic', 'genre'),
    cat('g2', 'Pop', 'genre'),
    cat('g3', 'Mandopop', 'genre'),
    cat('g4', 'Hip-Hop', 'genre'),
    cat('g5', 'Rock', 'genre'),
    cat('g6', 'Dance & Electronic', 'genre'),
    cat('g7', 'R&B & Soul', 'genre'),
    cat('g8', 'Indie & Alternative', 'genre'),
    cat('g9', 'Iraqi', 'genre'),
    cat('g10', 'Jazz', 'genre'),
    cat('m1', 'Sleep', 'mood'),
    cat('m2', 'Chill', 'mood'),
    cat('m3', 'Workout', 'mood'),
    cat('m4', 'Focus', 'mood'),
    cat('m5', 'Energize', 'mood')
  ]

  it('puts popular mainstream genres ahead of niche regional categories', () => {
    const curated = curateDiscover(sample, 10)
    expect(curated.popularGenres.map((g) => g.category.title)).toEqual([
      'Pop',
      'Hip-Hop',
      'Rock',
      'Dance & Electronic',
      'R&B & Soul',
      'Indie & Alternative',
      'Jazz'
    ])
    expect(curated.moreGenres.map((g) => g.category.title)).toEqual(['Carnatic', 'Mandopop', 'Iraqi'])
  })

  it('maps hours to the right time-of-day buckets and picks matching vibes', () => {
    expect(timeOfDayBucket(8)).toBe('morning')
    expect(timeOfDayBucket(14)).toBe('afternoon')
    expect(timeOfDayBucket(20)).toBe('evening')
    expect(timeOfDayBucket(2)).toBe('night')

    const night = curateDiscover(sample, 23)
    expect(night.forRightNow.some((s) => s.category.title === 'Sleep' || s.category.title === 'Chill')).toBe(true)
  })

  it('has Polish translations for every curated tagline', () => {
    const curated = curateDiscover(sample, 12)
    const all = [...curated.moods, ...curated.popularGenres, ...curated.moreGenres]
    for (const item of all) {
      expect(item.style.tagline in pl.text, item.style.tagline).toBe(true)
    }
  })
})
