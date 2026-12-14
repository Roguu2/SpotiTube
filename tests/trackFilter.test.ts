import { describe, expect, it } from 'vitest'
import type { UnifiedTrack } from '@core/types'
import { filterAndSortTracks } from '@/lib/trackFilter'

const track = (id: string, addedAt?: number): UnifiedTrack => ({
  id,
  providerId: 'spotify',
  source: 'spotify',
  sourceTrackId: id,
  title: `Track ${id}`,
  artists: [{ id: 'a1', name: 'Artist' }],
  durationMs: 180_000,
  ...(addedAt !== undefined ? { addedAt } : {})
})

describe('filterAndSortTracks date added sorting', () => {
  it('sorts tracks by addedAt descending or ascending', () => {
    const list = [track('a', 1_000), track('b', 3_000), track('c', 2_000)]
    expect(filterAndSortTracks(list, '', 'addedNewest').map((t) => t.id)).toEqual(['b', 'c', 'a'])
    expect(filterAndSortTracks(list, '', 'addedOldest').map((t) => t.id)).toEqual(['a', 'c', 'b'])
  })

  it('places newly dated tracks ahead of older undated ones in standard playlists', () => {
    const list = [track('old1'), track('old2'), track('new1', 2_000), track('new2', 3_000)]
    expect(filterAndSortTracks(list, '', 'addedNewest').map((t) => t.id)).toEqual(['new2', 'new1', 'old2', 'old1'])
    expect(filterAndSortTracks(list, '', 'addedOldest').map((t) => t.id)).toEqual(['old1', 'old2', 'new1', 'new2'])
  })

  it('respects newestFirstByDefault for undated tracks in liked playlists', () => {
    const list = [track('recent'), track('middle'), track('earliest')]
    expect(filterAndSortTracks(list, '', 'addedNewest', { newestFirstByDefault: true }).map((t) => t.id)).toEqual([
      'recent',
      'middle',
      'earliest'
    ])
    expect(filterAndSortTracks(list, '', 'addedOldest', { newestFirstByDefault: true }).map((t) => t.id)).toEqual([
      'earliest',
      'middle',
      'recent'
    ])
  })
})
