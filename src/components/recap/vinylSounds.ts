import { useAudioEngineStore } from '@/store/useAudioEngineStore'

/**
 * The turntable's own sounds for the Recap, synthesized (no files): the soft
 * thump and crackle of the needle landing in a groove, and the scratch of it
 * lifting off. They follow the app's volume, quietly under the music.
 */

const LEVEL = 0.22

let context: AudioContext | null = null
let noise: AudioBuffer | null = null
let crackle: AudioBuffer | null = null

function audio(): AudioContext | null {
  try {
    context ??= new AudioContext()
    if (context.state === 'suspended') void context.resume()
    return context
  } catch {
    return null
  }
}

function level(): number {
  const { volume, muted } = useAudioEngineStore.getState()
  return muted ? 0 : LEVEL * Math.max(0.15, volume)
}

function noiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noise) return noise
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  return noise
}

/** Dust on vinyl: sparse clicks of random size over a faint hiss. */
function crackleBuffer(ctx: AudioContext): AudioBuffer {
  if (crackle) return crackle
  const seconds = 2
  crackle = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate)
  const data = crackle.getChannelData(0)
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * 0.015
    if (Math.random() < 0.0007) {
      const size = Math.random() ** 2
      const length = 8 + Math.floor(Math.random() * 40)
      for (let k = 0; k < length && i + k < data.length; k++) {
        data[i + k] += (Math.random() * 2 - 1) * size * (1 - k / length)
      }
    }
  }
  return crackle
}

function envelope(ctx: AudioContext, peak: number, attack: number, hold: number, release: number, at: number): GainNode {
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(peak, at + attack)
  gain.gain.setValueAtTime(peak, at + attack + hold)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + hold + release)
  gain.connect(ctx.destination)
  return gain
}

/** The needle landing: a low thump, a tick of contact, then crackle fading into the music. */
export function playNeedleDrop(): void {
  const ctx = audio()
  const volume = level()
  if (!ctx || volume <= 0) return
  const now = ctx.currentTime + 0.01

  const thump = ctx.createOscillator()
  thump.type = 'sine'
  thump.frequency.setValueAtTime(95, now)
  thump.frequency.exponentialRampToValueAtTime(48, now + 0.18)
  thump.connect(envelope(ctx, volume * 1.6, 0.004, 0.02, 0.22, now))
  thump.start(now)
  thump.stop(now + 0.3)

  const tick = ctx.createBufferSource()
  tick.buffer = noiseBuffer(ctx)
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = 2_600
  band.Q.value = 1.2
  tick.connect(band)
  band.connect(envelope(ctx, volume * 0.9, 0.002, 0.01, 0.07, now))
  tick.start(now, Math.random() * 0.5, 0.12)

  const dust = ctx.createBufferSource()
  dust.buffer = crackleBuffer(ctx)
  const tone = ctx.createBiquadFilter()
  tone.type = 'highpass'
  tone.frequency.value = 900
  dust.connect(tone)
  tone.connect(envelope(ctx, volume * 1.4, 0.05, 0.6, 1.3, now + 0.05))
  dust.start(now + 0.05, 0, 2)
}

let lastScratch = 0

/**
 * A DJ scratch while the record is dragged: a burst of filtered noise whose pitch
 * follows how fast (and which way) the record is pushed. `speed` is degrees per
 * millisecond, negative backwards.
 */
export function playScratch(speed: number): void {
  const ctx = audio()
  const volume = level()
  if (!ctx || volume <= 0) return
  const nowMs = performance.now()
  if (nowMs - lastScratch < 55) return
  lastScratch = nowMs
  const now = ctx.currentTime + 0.005
  const amount = Math.min(1, Math.abs(speed) / 1.2)
  const from = speed >= 0 ? 700 : 2_400
  const to = (speed >= 0 ? 2_400 : 700) * (0.6 + amount)

  const scratch = ctx.createBufferSource()
  scratch.buffer = noiseBuffer(ctx)
  const sweep = ctx.createBiquadFilter()
  sweep.type = 'bandpass'
  sweep.Q.value = 6
  sweep.frequency.setValueAtTime(from, now)
  sweep.frequency.exponentialRampToValueAtTime(Math.max(200, to), now + 0.09)
  scratch.connect(sweep)
  sweep.connect(envelope(ctx, volume * (0.6 + amount * 1.4), 0.004, 0.03, 0.06, now))
  scratch.start(now, Math.random() * 0.5, 0.12)

  // The "wikka": a pitched voice sliding with the hand.
  const voice = ctx.createOscillator()
  voice.type = 'sawtooth'
  voice.frequency.setValueAtTime(speed >= 0 ? 160 : 420, now)
  voice.frequency.exponentialRampToValueAtTime((speed >= 0 ? 420 : 160) * (0.7 + amount * 0.6), now + 0.09)
  const muffle = ctx.createBiquadFilter()
  muffle.type = 'lowpass'
  muffle.frequency.value = 1_400
  voice.connect(muffle)
  muffle.connect(envelope(ctx, volume * 0.35 * amount, 0.004, 0.03, 0.05, now))
  voice.start(now)
  voice.stop(now + 0.14)
}

/** The platter winding down when the motor stops: a hum sliding down to nothing. */
export function playSpinDown(seconds = 2.2): void {
  const ctx = audio()
  const volume = level()
  if (!ctx || volume <= 0) return
  const now = ctx.currentTime + 0.01
  const hum = ctx.createOscillator()
  hum.type = 'sawtooth'
  hum.frequency.setValueAtTime(110, now)
  hum.frequency.exponentialRampToValueAtTime(18, now + seconds)
  const muffle = ctx.createBiquadFilter()
  muffle.type = 'lowpass'
  muffle.frequency.setValueAtTime(900, now)
  muffle.frequency.exponentialRampToValueAtTime(80, now + seconds)
  hum.connect(muffle)
  muffle.connect(envelope(ctx, volume * 0.5, 0.05, seconds * 0.4, seconds * 0.6, now))
  hum.start(now)
  hum.stop(now + seconds + 0.1)
}

/** The needle lifting off: a short scratch. */
export function playNeedleLift(): void {
  const ctx = audio()
  const volume = level()
  if (!ctx || volume <= 0) return
  const now = ctx.currentTime + 0.01
  const scratch = ctx.createBufferSource()
  scratch.buffer = noiseBuffer(ctx)
  const sweep = ctx.createBiquadFilter()
  sweep.type = 'bandpass'
  sweep.Q.value = 3
  sweep.frequency.setValueAtTime(1_800, now)
  sweep.frequency.exponentialRampToValueAtTime(5_500, now + 0.14)
  scratch.connect(sweep)
  sweep.connect(envelope(ctx, volume * 0.8, 0.005, 0.04, 0.12, now))
  scratch.start(now, Math.random() * 0.5, 0.2)
}
