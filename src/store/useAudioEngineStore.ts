import { create } from 'zustand'
import { getAudioEngine, type AudioEngine, type TransportState } from '@/audio/AudioEngine'
import { getEmbedPlayer, type YouTubeEmbedPlayer } from '@/audio/YouTubeEmbedPlayer'
import { getMediaSessionAnchor } from '@/audio/MediaSessionAnchor'
import { readStoredJson, writeStoredJson } from '@/lib/util'

const VOLUME_KEY = 'spotitube.volume'

interface StoredVolume {
  volume: number
  muted: boolean
}

function readVolume(): StoredVolume {
  const parsed = readStoredJson(VOLUME_KEY) as Partial<StoredVolume> | null
  if (parsed && typeof parsed.volume === 'number') {
    return { volume: Math.min(1, Math.max(0, parsed.volume)), muted: parsed.muted === true }
  }
  return { volume: 0.8, muted: false }
}

function writeVolume(value: StoredVolume): void {
  writeStoredJson(VOLUME_KEY, value)
}

export type Backend = 'direct' | 'embed'

/** What to load: a direct audio URL, or a YouTube video for the official player. */
export type TrackMedia = { kind: 'url'; url: string } | { kind: 'youtube'; videoId: string }

interface AudioEngineState {
  hydrated: boolean
  transport: TransportState
  volume: number
  muted: boolean
  currentTrackId: string | null
  /** Which player currently produces sound: direct `<audio>` or YouTube's official player. */
  backend: Backend

  init(): Promise<void>
  loadTrack(trackId: string, media: TrackMedia, options?: { autoplay?: boolean; startAt?: number }): Promise<void>
  play(): Promise<void>
  pause(): void
  toggle(): Promise<void>
  stop(): void
  seek(seconds: number): void
  setVolume(volume: number): void
  toggleMute(): void
}

let engine: AudioEngine | null = null
let embed: YouTubeEmbedPlayer | null = null

function requireEngine(): AudioEngine {
  if (!engine) throw new Error('Audio engine is not initialised')
  return engine
}

function requireEmbed(): YouTubeEmbedPlayer {
  if (!embed) throw new Error('Audio engine is not initialised')
  return embed
}

export const useAudioEngineStore = create<AudioEngineState>((set, get) => ({
  hydrated: false,
  transport: {
    src: null,
    isPlaying: false,
    isBuffering: false,
    currentTime: 0,
    duration: 0,
    bufferedAhead: 0,
    ended: false,
    error: null
  },
  ...readVolume(),
  currentTrackId: null,
  backend: 'direct',

  async init() {
    if (engine) return
    engine = getAudioEngine()
    embed = getEmbedPlayer()
    const { volume, muted } = get()
    engine.setVolume(volume)
    engine.setMuted(muted)
    embed.setVolume(volume, muted)
    // Only the active backend drives the UI's transport.
    engine.subscribe((transport) => get().backend === 'direct' && set({ transport }))
    const anchor = getMediaSessionAnchor()
    embed.subscribe((transport) => {
      // The OS media controls follow the app's own document only while it plays something too.
      anchor.sync(transport.isPlaying)
      if (get().backend === 'embed') set({ transport })
    })
    set({ hydrated: true })
  },

  async loadTrack(trackId, media, options) {
    const e = requireEngine()
    const y = requireEmbed()
    if (trackId !== get().currentTrackId) set({ currentTrackId: trackId })

    const startAt = options?.startAt ?? 0
    const autoplay = options?.autoplay ?? true

    if (media.kind === 'youtube') {
      e.stop()
      set({ backend: 'embed', transport: y.getTransport() })
      await y.load(media.videoId, { autoplay, startAt })
    } else {
      y.stop()
      set({ backend: 'direct', transport: e.getTransport() })
      await e.load(media.url, { autoplay, startAt })
    }
  },

  play: () => (get().backend === 'embed' ? Promise.resolve(requireEmbed().play()) : requireEngine().play()),
  pause: () => (get().backend === 'embed' ? requireEmbed().pause() : requireEngine().pause()),
  toggle: () => (get().backend === 'embed' ? Promise.resolve(requireEmbed().toggle()) : requireEngine().toggle()),
  stop: () => {
    requireEngine().stop()
    requireEmbed().stop()
    set({ currentTrackId: null, backend: 'direct' })
  },
  seek: (seconds) => (get().backend === 'embed' ? requireEmbed().seek(seconds) : requireEngine().seek(seconds)),

  setVolume(volume) {
    const e = requireEngine()
    const muted = volume > 0 ? false : get().muted
    e.setVolume(volume)
    e.setMuted(muted)
    requireEmbed().setVolume(volume, muted)
    set({ volume, muted })
    writeVolume({ volume, muted })
  },

  toggleMute() {
    const muted = !get().muted
    requireEngine().setMuted(muted)
    requireEmbed().setVolume(get().volume, muted)
    set({ muted })
    writeVolume({ volume: get().volume, muted })
  }
}))
