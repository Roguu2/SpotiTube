import type { ListeningEntry } from '@core/ipc'
import type { UnifiedTrack } from '@core/types'

/** Listening is reported in batches; the main process keeps the year's tallies. */
const REPORT_INTERVAL_MS = 30_000

const pending = new Map<string, ListeningEntry>()

function entryFor(track: UnifiedTrack): ListeningEntry {
  let entry = pending.get(track.id)
  if (!entry) {
    entry = { track, seconds: 0, plays: 0 }
    pending.set(track.id, entry)
  }
  return entry
}

/** Seconds actually heard (songs and stations), for the year's Recap. */
export function addListening(track: UnifiedTrack, seconds: number): void {
  entryFor(track).seconds += seconds
}

/** A play that counts (the same rule as listening history). */
export function countPlay(track: UnifiedTrack): void {
  entryFor(track).plays += 1
}

export function reportListening(): void {
  if (!pending.size) return
  const entries = [...pending.values()]
  pending.clear()
  void window.electronAPI.stats.record(entries).catch((error: unknown) => console.error('Failed to save listening stats:', error))
}

window.setInterval(reportListening, REPORT_INTERVAL_MS)
