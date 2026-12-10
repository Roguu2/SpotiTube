import { volumeGain } from './volume'
import { t } from '@/i18n'

export interface TransportState {
  src: string | null
  isPlaying: boolean
  isBuffering: boolean
  currentTime: number
  duration: number
  /** Seconds of media buffered ahead of the playhead. */
  bufferedAhead: number
  ended: boolean
  error: string | null
}

type Listener = (state: TransportState) => void

/** A playing element whose playhead has not moved for this long is treated as failed. */
const STALL_LIMIT_SECONDS = 8

const INITIAL_TRANSPORT: TransportState = {
  src: null,
  isPlaying: false,
  isBuffering: false,
  currentTime: 0,
  duration: 0,
  bufferedAhead: 0,
  ended: false,
  error: null
}

/**
 * Direct HTML5 `<audio>` playback engine for proxied streams (YouTube direct
 * audio, live radio stations and the offline synth fallback).
 */
export class AudioEngine {
  private readonly media: HTMLAudioElement
  private volume = 1
  private muted = false
  private transport: TransportState = { ...INITIAL_TRANSPORT }
  private readonly listeners = new Set<Listener>()
  private loadToken = 0

  constructor() {
    this.media = new Audio()
    this.media.crossOrigin = 'anonymous'
    this.media.preload = 'auto'
    this.applyVolume()
    this.bindMediaEvents()
    this.bindStallWatchdog()
  }

  /** Loads a new source. Resolves once metadata is available (or rejects on error). */
  async load(src: string, { autoplay = true, startAt = 0 } = {}): Promise<void> {
    const token = ++this.loadToken
    this.media.pause()
    this.update({ ...INITIAL_TRANSPORT, src, isBuffering: true })
    this.media.src = src
    this.media.load()

    await new Promise<void>((resolve, reject) => {
      const cleanup = (): void => {
        this.media.removeEventListener('loadedmetadata', onLoaded)
        this.media.removeEventListener('error', onError)
      }
      const onLoaded = (): void => {
        cleanup()
        resolve()
      }
      const onError = (): void => {
        cleanup()
        reject(new Error(this.describeMediaError()))
      }
      this.media.addEventListener('loadedmetadata', onLoaded)
      this.media.addEventListener('error', onError)
    })

    // A newer load() superseded this one while we waited.
    if (token !== this.loadToken) return
    if (startAt > 0) this.media.currentTime = Math.min(startAt, this.media.duration || startAt)
    if (autoplay) await this.play()
  }

  async play(): Promise<void> {
    if (!this.media.src) return
    if (this.transport.ended) this.media.currentTime = 0
    await this.media.play()
  }

  pause(): void {
    this.media.pause()
  }

  async toggle(): Promise<void> {
    if (this.media.paused) await this.play()
    else this.pause()
  }

  stop(): void {
    this.media.pause()
    this.media.removeAttribute('src')
    this.media.load()
    this.update({ ...INITIAL_TRANSPORT })
  }

  seek(seconds: number): void {
    const duration = this.media.duration
    if (!Number.isFinite(duration)) return
    this.media.currentTime = Math.min(Math.max(0, seconds), Math.max(0, duration - 0.05))
    this.update({ currentTime: this.media.currentTime, ended: false })
  }

  setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, volume))
    this.applyVolume()
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    this.applyVolume()
  }

  getTransport(): TransportState {
    return this.transport
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    listener(this.transport)
    return () => this.listeners.delete(listener)
  }

  private applyVolume(): void {
    // Same decibel curve as the YouTube player, so the slider feels linear in loudness.
    this.media.muted = this.muted
    this.media.volume = this.muted ? 0 : volumeGain(this.volume)
  }

  private bufferedAhead(): number {
    const now = this.media.currentTime
    const ranges = this.media.buffered
    for (let i = 0; i < ranges.length; i++) {
      if (ranges.start(i) <= now && now <= ranges.end(i)) return ranges.end(i) - now
    }
    return 0
  }

  private describeMediaError(): string {
    const error = this.media.error
    if (!error) return t('Playback failed')
    switch (error.code) {
      case MediaError.MEDIA_ERR_ABORTED:
        return t('Playback was aborted')
      case MediaError.MEDIA_ERR_NETWORK:
        return t('Network error while streaming')
      case MediaError.MEDIA_ERR_DECODE:
        return t('The audio stream could not be decoded')
      case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
        return error.message || t('Stream unavailable or format not supported')
      default:
        return error.message || t('Playback failed')
    }
  }

  /** A stream that stops delivering data would otherwise leave the element waiting forever. */
  private bindStallWatchdog(): void {
    let lastTime = -1
    let stalledSeconds = 0
    window.setInterval(() => {
      const media = this.media
      if (media.paused || media.ended || !media.getAttribute('src')) {
        stalledSeconds = 0
        lastTime = -1
        return
      }
      if (media.currentTime === lastTime) stalledSeconds++
      else stalledSeconds = 0
      lastTime = media.currentTime
      if (stalledSeconds >= STALL_LIMIT_SECONDS) {
        stalledSeconds = 0
        media.pause()
        this.update({ isPlaying: false, isBuffering: false, error: t('The stream stopped delivering audio') })
      }
    }, 1000)
  }

  private bindMediaEvents(): void {
    const media = this.media
    media.addEventListener('play', () => this.update({ isPlaying: true, ended: false }))
    media.addEventListener('pause', () => this.update({ isPlaying: false }))
    media.addEventListener('playing', () => this.update({ isBuffering: false }))
    media.addEventListener('waiting', () => this.update({ isBuffering: true }))
    media.addEventListener('canplay', () => this.update({ isBuffering: false }))
    media.addEventListener('durationchange', () =>
      this.update({ duration: Number.isFinite(media.duration) ? media.duration : 0 })
    )
    media.addEventListener('timeupdate', () =>
      this.update({ currentTime: media.currentTime, bufferedAhead: this.bufferedAhead() })
    )
    media.addEventListener('progress', () => this.update({ bufferedAhead: this.bufferedAhead() }))
    media.addEventListener('ended', () => this.update({ isPlaying: false, ended: true }))
    media.addEventListener('error', () => {
      if (!media.getAttribute('src')) return
      this.update({ isPlaying: false, isBuffering: false, error: this.describeMediaError() })
    })
  }

  private update(patch: Partial<TransportState>): void {
    this.transport = { ...this.transport, ...patch }
    for (const listener of this.listeners) listener(this.transport)
  }
}

let shared: AudioEngine | null = null

/** The app-wide direct audio engine. */
export function getAudioEngine(): AudioEngine {
  shared ??= new AudioEngine()
  return shared
}
