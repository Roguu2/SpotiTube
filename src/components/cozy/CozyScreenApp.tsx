import { useEffect } from 'react'
import type { CozyScreenCommand, CozyScreenState } from '@core/ipc'
import { usePlayerStore } from '@/store/usePlayerStore'
import { useAudioEngineStore } from '@/store/useAudioEngineStore'
import { useLyricsStore } from '@/store/useLyricsStore'
import { useSettingsStore } from '@/store/useSettingsStore'
import { CozyView } from './CozyView'
import { isCompanionId, isCompanionLook } from './Companion'
import { isSceneChoice } from './scenes'

function send(command: CozyScreenCommand): void {
  window.electronAPI.cozyScreen.command(command)
}

/** Fills this window's stores with what the app's window is playing. Nothing here plays sound. */
function apply(state: CozyScreenState): void {
  const { current, next } = state
  usePlayerStore.setState({
    current,
    queue: current ? (next ? [current, next] : [current]) : [],
    order: next ? [0, 1] : [0],
    position: 0
  })
  useAudioEngineStore.setState((s) => ({
    hydrated: true,
    // Never 'embed': YouTube's player lives in the app's window, so the TV shows the cover.
    backend: 'direct',
    volume: state.volume,
    muted: state.muted,
    transport: {
      ...s.transport,
      src: current ? `cozy-screen:${current.id}` : null,
      isPlaying: state.isPlaying,
      isBuffering: state.isBuffering,
      currentTime: state.currentTime,
      duration: state.duration
    }
  }))
  if (current) useLyricsStore.setState((s) => ({ offsets: { ...s.offsets, [current.id]: state.lyricsOffset } }))
  useSettingsStore.setState((s) => ({
    cozyCompanion: isCompanionId(state.companion) ? state.companion : s.cozyCompanion,
    cozyCompanionLook: isCompanionLook(state.companionLook) ? state.companionLook : s.cozyCompanionLook,
    cozyScene: isSceneChoice(state.scene) ? state.scene : s.cozyScene
  }))
}

/**
 * The cozy screen on a TV or second monitor: cozy mode in its own fullscreen window.
 * It mirrors the app's window, and its buttons are carried out there.
 */
export function CozyScreenApp() {
  useEffect(() => {
    // Buttons and the mouse wheel act on the app's window instead of this one.
    usePlayerStore.setState({
      togglePlay: async () => send({ type: 'toggle-play' }),
      next: async () => send({ type: 'next' }),
      previous: async () => send({ type: 'previous' })
    })
    useAudioEngineStore.setState({
      setVolume: (volume: number) => send({ type: 'volume', volume: Math.min(1, Math.max(0, volume)) }),
      toggleMute: () => send({ type: 'toggle-mute' })
    })
    const off = window.electronAPI.cozyScreen.onState(apply)
    window.electronAPI.cozyScreen.ready()
    document.title = 'SpotiTube · Cozy'
    return off
  }, [])

  return (
    <div className="h-screen w-screen">
      <CozyView screen />
    </div>
  )
}
