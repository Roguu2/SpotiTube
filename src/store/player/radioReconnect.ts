/** A live station that drops is reconnected, at most this many times a minute. */
const MAX_RADIO_RECONNECTS = 3
const RADIO_RECONNECT_WINDOW_MS = 60_000

let radioReconnects: { trackId: string; at: number[] } = { trackId: '', at: [] }

/** Whether a dropped station may be reconnected once more (and counts the attempt). */
export function mayReconnect(trackId: string): boolean {
  const now = Date.now()
  if (radioReconnects.trackId !== trackId) radioReconnects = { trackId, at: [] }
  radioReconnects.at = radioReconnects.at.filter((t) => now - t < RADIO_RECONNECT_WINDOW_MS)
  if (radioReconnects.at.length >= MAX_RADIO_RECONNECTS) return false
  radioReconnects.at.push(now)
  return true
}
