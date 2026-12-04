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
