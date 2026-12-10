import { describe, expect, it } from 'vitest'
import type { UnifiedPlaylist } from '@core/types'
import { applyPlaylistOrder, reorderPlaylistIds } from '@/lib/playlistOrder'

const pl = (id: string, name = id): UnifiedPlaylist => ({
  id,
  providerId: 'hybrid',
  source: 'hybrid',
  sourcePlaylistId: id,
  name,
  trackCount: 5,
  editable: true
})

describe('playlistOrder', () => {
  it('applies saved custom order and appends unseen playlists in original order', () => {
    const items = [pl('a'), pl('b'), pl('c'), pl('d')]
    expect(applyPlaylistOrder(items, ['c', 'a']).map((p) => p.id)).toEqual(['c', 'a', 'b', 'd'])
  })

  it('moves a playlist before or after another playlist', () => {
    expect(reorderPlaylistIds(['a', 'b', 'c', 'd'], 'd', 'b', 'before')).toEqual(['a', 'd', 'b', 'c'])
    expect(reorderPlaylistIds(['a', 'b', 'c', 'd'], 'a', 'c', 'after')).toEqual(['b', 'c', 'a', 'd'])
    expect(reorderPlaylistIds(['a', 'b', 'c'], 'b', 'b', 'before')).toEqual(['a', 'b', 'c'])
  })
})
