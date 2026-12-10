import type { UnifiedTrack } from '@core/types'
import { shuffle as shuffleCopy } from '@/lib/util'

/** Same song, different upload ("Official Video", "Remastered" …) — compared loosely. */
export function songKey(track: UnifiedTrack): string {
  const title = track.title
    .toLowerCase()
    .replace(/[([{].*?[)\]}]/g, ' ')
    .replace(/\b(official|video|audio|lyrics?|visualizer|remaster(ed)?|hd|4k)\b/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
  return `${title}|${(track.artists[0]?.name ?? '').toLowerCase()}`
}

export function shuffled(length: number, first: number): number[] {
  return [first, ...shuffleCopy(Array.from({ length }, (_, i) => i).filter((i) => i !== first))]
}

/** Restores playlist order for unplayed tracks: those after `anchor` first, then the ones before it. */
export function unshuffled(indices: number[], anchor: number): number[] {
  const sorted = [...indices].sort((a, b) => a - b)
  return [...sorted.filter((i) => i > anchor), ...sorted.filter((i) => i < anchor)]
}

export interface QueueArrays {
  queue: UnifiedTrack[]
  order: number[]
  position: number
  manual: number[]
  autoplay: number[]
}

/**
 * Drops unreferenced tracks (left behind by removals/clears) and trims very old
 * already-played entries past `maxHistoryBehind`, re-indexing `order`, `manual`
 * and `autoplay` cleanly so endless autoplay/radio sessions stay bounded.
 */
export function compactQueue(state: QueueArrays, maxHistoryBehind = 500): QueueArrays {
  const trim = Math.max(0, state.position - maxHistoryBehind)
  const trimmedOrder = trim > 0 ? state.order.slice(trim) : state.order
  const position = state.position - trim

  const indexMap = new Map<number, number>()
  const queue: UnifiedTrack[] = []
  const order: number[] = []
  for (const oldIndex of trimmedOrder) {
    let mapped = indexMap.get(oldIndex)
    if (mapped === undefined) {
      const track = state.queue[oldIndex]
      if (!track) continue
      mapped = queue.length
      indexMap.set(oldIndex, mapped)
      queue.push(track)
    }
    order.push(mapped)
  }

  const remap = (list: number[]): number[] =>
    list.map((i) => indexMap.get(i)).filter((i): i is number => i !== undefined)

  return {
    queue,
    order,
    position: Math.min(position, Math.max(0, order.length - 1)),
    manual: remap(state.manual),
    autoplay: remap(state.autoplay)
  }
}
