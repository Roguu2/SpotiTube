import { useEffect } from 'react'
import { nowPlayingText } from '@/lib/radio'
import { useAudioEngineStore } from '@/store/useAudioEngineStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { usePlayerStore } from '@/store/usePlayerStore'
import { useRadioStore } from '@/store/useRadioStore'
import { useSettingsStore } from '@/store/useSettingsStore'
import { toast } from '@/store/useToastStore'
import { useUpdateStore } from '@/store/useUpdateStore'
import { errorText } from '@/lib/util'
import { t } from '@/i18n'

const SEEK_STEP_SECONDS = 10

/**
 * One-time wiring between the stores, the main process and the OS:
 * initial data, library change events, media keys / MediaSession, tray
 * now-playing info and auto-advance at the end of a track.
 */
export function useAppBootstrap(): void {
  useEffect(() => {
    void useSettingsStore.getState().load()
    const offUpdates = useUpdateStore.getState().init()
    void useLibraryStore.getState().loadCachedLibrary()
    void useLibraryStore.getState().loadLibrary({ silent: true })
    useAudioEngineStore
      .getState()
      .init()
      .catch((error: unknown) => toast.error(t('Audio engine failed to start: {error}', { error: errorText(error) })))

    const offLibrary = window.electronAPI.library.onChanged(() => {
      void useLibraryStore.getState().loadLibrary({ silent: true })
      void useSettingsStore.getState().refreshAuth()
    })

    const recoverLibraryIfNeeded = (): void => {
      const lib = useLibraryStore.getState()
      if (lib.loading) return
      const hasProviderError = lib.providers.some((p) => Boolean(p.error))
      if (lib.error || hasProviderError || !lib.loaded || lib.playlists.length === 0) {
        void lib.loadLibrary({ silent: true })
      }
    }
    const onOnline = (): void => recoverLibraryIfNeeded()
    const onVisibilityChange = (): void => {
      if (!document.hidden) recoverLibraryIfNeeded()
    }
    window.addEventListener('online', onOnline)
    document.addEventListener('visibilitychange', onVisibilityChange)

    const player = usePlayerStore.getState
    const offMedia = window.electronAPI.media.onCommand((command) => {
      if (command === 'play-pause') void player().togglePlay()
      else if (command === 'next') void player().next()
      else if (command === 'previous') void player().previous()
      else if (command === 'stop') player().pause()
    })

    if ('mediaSession' in navigator) {
      const session = navigator.mediaSession
      // Through the player, so a restored (not yet loaded) track starts too.
      session.setActionHandler('play', () => void player().play())
      session.setActionHandler('pause', () => player().pause())
      session.setActionHandler('stop', () => player().pause())
      session.setActionHandler('previoustrack', () => void player().previous())
      session.setActionHandler('nexttrack', () => void player().next())
      session.setActionHandler('seekto', (details) => details.seekTime !== undefined && player().seek(details.seekTime))
      session.setActionHandler('seekbackward', (d) => player().seek(player().currentTime() - (d.seekOffset ?? SEEK_STEP_SECONDS)))
      session.setActionHandler('seekforward', (d) => player().seek(player().currentTime() + (d.seekOffset ?? SEEK_STEP_SECONDS)))
    }

    // Auto-advance, OS playback state and the tray tooltip follow the transport.
    let wasEnded = false
    let lastError: string | null = null
    let lastTraySignature = ''
    /** What the OS was last told; it extrapolates from there, so it only needs telling on a jump. */
    let lastPosition: { position: number; at: number; rate: number; playing: boolean; duration: number } | null = null
    const offTransport = useAudioEngineStore.subscribe((state) => {
      const { ended, isPlaying, duration, currentTime, error } = state.transport
      if (ended && !wasEnded) void player().handleEnded()
      wasEnded = ended
      // A failure after playback started (stream cut off, upload refused) is recovered, not left silent.
      if (error && error !== lastError) void player().recoverPlayback()
      lastError = error

      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused'
        if (duration > 0 && currentTime <= duration) {
          const now = performance.now()
          const rate = 1
          const expected = lastPosition
            ? lastPosition.position + (lastPosition.playing ? ((now - lastPosition.at) / 1000) * lastPosition.rate : 0)
            : NaN
          const changed =
            !lastPosition ||
            lastPosition.playing !== isPlaying ||
            lastPosition.rate !== rate ||
            lastPosition.duration !== duration ||
            !(Math.abs(expected - currentTime) < 1.5)
          if (changed) {
            try {
              navigator.mediaSession.setPositionState({ duration, position: currentTime, playbackRate: rate })
              lastPosition = { position: currentTime, at: now, rate, playing: isPlaying, duration }
            } catch {
              // Position can briefly exceed duration while seeking; ignore that frame.
            }
          }
        }
      }

      const track = player().current
      const text = track ? nowPlayingText(track, useRadioStore.getState().liveTitles[track.id]) : null
      const signature = `${track?.id ?? ''}|${text?.title ?? ''}|${isPlaying}`
      if (signature !== lastTraySignature) {
        lastTraySignature = signature
        window.electronAPI.media.updateNowPlaying(track && text ? { ...text, isPlaying } : null)
      }
    })

    return () => {
      window.removeEventListener('online', onOnline)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      offLibrary()
      offMedia()
      offTransport()
      offUpdates()
    }
  }, [])
}
