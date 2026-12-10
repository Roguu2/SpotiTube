import { describe, expect, it } from 'vitest'
import type { UnifiedTrack } from '@core/types'
import { compactQueue, shuffled, songKey, unshuffled } from '@/store/player/queueOrder'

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

  it('compacts unreferenced entries and old played history while preserving active indices', () => {
    const tracks = Array.from({ length: 10 }, (_, i) => track(`Song ${i}`, 'Artist'))
    // Tracks 0, 1, 4, 8 are unreferenced; position is 4 (playing tracks[6]) with maxHistoryBehind = 2.
    const compacted = compactQueue(
      {
        queue: tracks,
        order: [2, 3, 5, 6, 7, 9],
        position: 3,
        manual: [7],
        autoplay: [9]
      },
      2
    )
    // Trim = 3 - 2 = 1 -> order drops [2], leaving [3, 5, 6, 7, 9] remapped to [0, 1, 2, 3, 4]
    expect(compacted.queue.map((t) => t.title)).toEqual(['Song 3', 'Song 5', 'Song 6', 'Song 7', 'Song 9'])
    expect(compacted.order).toEqual([0, 1, 2, 3, 4])
    expect(compacted.position).toBe(2)
    expect(compacted.queue[compacted.order[compacted.position]].title).toBe('Song 6')
    expect(compacted.manual).toEqual([3])
    expect(compacted.autoplay).toEqual([4])
  })
})
