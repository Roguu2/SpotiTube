/**
 * How loud the volume slider plays, shared by both playback paths (our own audio
 * engine and YouTube's embedded player) so a slider position sounds the same on either.
 *
 * The slider maps to decibels in a straight line: full volume at the top, 40 dB quieter
 * at the very bottom, and silence only at zero. That is 4 dB per tenth of the slider,
 * so every step is audible: half way is about a quarter as loud as full volume.
 */
export const VOLUME_RANGE_DB = 40

/** Linear gain (0–1) for a slider value (0–1). */
export function volumeGain(volume: number): number {
  const v = Math.min(1, Math.max(0, volume))
  if (v <= 0) return 0
  return 10 ** (((v - 1) * VOLUME_RANGE_DB) / 20)
}
