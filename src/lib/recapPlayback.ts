/**
 * Set while the Recap plays its soundtrack. Those clips are the Recap showing you
 * your year, not listening: they stay out of the year's tallies, Recently played
 * and the saved session (which keeps the queue you had before).
 */
let active = false

export function setRecapPlayback(value: boolean): void {
  active = value
}

export function isRecapPlayback(): boolean {
  return active
}
