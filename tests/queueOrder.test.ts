import { describe, expect, it } from 'vitest'
import type { UnifiedTrack } from '@core/types'
import { shuffled, songKey, unshuffled } from '@/store/player/queueOrder'

const track = (title: string, artist: string): UnifiedTrack => ({
  id: `spotify:${title}`,
  providerId: 'spotify',
  source: 'spotify',
  sourceTrackId: title,
  title,
  artists: [{ id: '1', name: artist }],
  durationMs: 180_000
})

describe('queueOrder', () => {
  it('normalizes song keys across official video / remaster suffixes', () => {
    expect(songKey(track('Take On Me (Official Video)', 'a-ha'))).toBe(songKey(track('Take On Me - Remastered', 'A-HA')))
  })

  it('keeps the starting track first when shuffling', () => {
    const order = shuffled(10, 4)
    expect(order[0]).toBe(4)
    expect([...order].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
  })

  it('restores playlist order after anchor first, then wraps before anchor', () => {
    expect(unshuffled([7, 1, 5, 0, 4], 3)).toEqual([4, 5, 7, 0, 1])
  })
})
