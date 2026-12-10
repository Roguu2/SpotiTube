import type { UnifiedPlaylist } from '@core/types'

/** Custom MIME type used when dragging a playlist to reorder it in the sidebar or library. */
export const PLAYLIST_DRAG_MIME = 'application/x-spotitube-playlist'

/**
 * Orders playlists according to the user's saved id sequence; any new playlists
 * not yet in `savedOrder` keep their relative order at the end.
 */
export function applyPlaylistOrder(playlists: UnifiedPlaylist[], savedOrder: string[]): UnifiedPlaylist[] {
  if (!savedOrder.length) return playlists
  const rank = new Map<string, number>()
  savedOrder.forEach((id, index) => rank.set(id, index))
  return [...playlists].sort((a, b) => {
    const ra = rank.get(a.id)
    const rb = rank.get(b.id)
    if (ra !== undefined && rb !== undefined) return ra - rb
    if (ra !== undefined) return -1
    if (rb !== undefined) return 1
    return 0
  })
}

/** Moves `fromId` right before or after `toId` inside `currentIds`. */
export function reorderPlaylistIds(
  currentIds: string[],
  fromId: string,
  toId: string,
  place: 'before' | 'after'
): string[] {
  if (fromId === toId) return currentIds
  const from = currentIds.indexOf(fromId)
  const target = currentIds.indexOf(toId)
  if (from < 0 || target < 0) return currentIds
  const next = currentIds.filter((id) => id !== fromId)
  const insertAt = next.indexOf(toId) + (place === 'after' ? 1 : 0)
  next.splice(insertAt, 0, fromId)
  return next
}
