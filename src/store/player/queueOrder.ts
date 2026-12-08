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
