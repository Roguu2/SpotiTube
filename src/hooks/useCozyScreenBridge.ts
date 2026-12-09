import { useEffect } from 'react'
import { create } from 'zustand'
import type { CozyScreenCommand, CozyScreenState } from '@core/ipc'
import { usePlayerStore } from '@/store/usePlayerStore'
import { useAudioEngineStore } from '@/store/useAudioEngineStore'
import { useLyricsStore } from '@/store/useLyricsStore'
import { useSettingsStore } from '@/store/useSettingsStore'

/** Whether cozy mode is showing on another screen right now. */
export const useCozyScreenStore = create<{ open: boolean }>(() => ({ open: false }))

/** The playhead moves constantly; the cozy screen hears about it at most this often. */
const SEND_EVERY_MS = 100

function snapshot(): CozyScreenState {
  const player = usePlayerStore.getState()
  const engine = useAudioEngineStore.getState()
  const settings = useSettingsStore.getState()
  const current = player.current
  return {
    current,
    next: player.queue[player.order[player.position + 1]] ?? null,
    isPlaying: engine.transport.isPlaying,
    isBuffering: engine.transport.isBuffering,
    currentTime: engine.transport.currentTime,
    duration: engine.transport.duration,
    volume: engine.volume,
    muted: engine.muted,
    lyricsOffset: current ? (useLyricsStore.getState().offsets[current.id] ?? 0) : 0,
    companion: settings.cozyCompanion,
    companionLook: settings.cozyCompanionLook,
    scene: settings.cozyScene
  }
}

function run(command: CozyScreenCommand): void {
  const player = usePlayerStore.getState()
  const engine = useAudioEngineStore.getState()
  switch (command.type) {
    case 'toggle-play':
      void player.togglePlay()
      break
    case 'next':
      void player.next()
      break
    case 'previous':
      void player.previous()
      break
    case 'toggle-mute':
      engine.toggleMute()
      break
    case 'volume':
      engine.setVolume(command.volume)
      break
  }
}

/**
 * The app window's half of the cozy screen: while it is open, sends it what is
 * playing (throttled for the playhead, at once for anything else) and carries
 * out its buttons. Lives in App, so it keeps going after you leave cozy mode here.
 */
export function useCozyScreenBridge(): void {
  const open = useCozyScreenStore((s) => s.open)

  useEffect(() => {
    const api = window.electronAPI.cozyScreen
    const offChanged = api.onChanged((isOpen) => {
      useCozyScreenStore.setState({ open: isOpen })
      // Opening, or the screen saying it is ready: send everything right away.
      if (isOpen) api.pushState(snapshot())
    })
    const offCommand = api.onCommand(run)
    return () => {
      offChanged()
      offCommand()
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const api = window.electronAPI.cozyScreen
    let timer: number | null = null
    let lastSent = 0
    const send = (): void => {
      if (timer !== null) window.clearTimeout(timer)
      timer = null
      lastSent = performance.now()
      api.pushState(snapshot())
    }
    const sendSoon = (): void => {
      if (timer !== null) return
      timer = window.setTimeout(send, Math.max(0, SEND_EVERY_MS - (performance.now() - lastSent)))
    }
    const unsubscribers = [
      usePlayerStore.subscribe((s, prev) => {
        if (s.current !== prev.current || s.queue !== prev.queue || s.order !== prev.order || s.position !== prev.position) send()
      }),
      useAudioEngineStore.subscribe((s, prev) => {
        if (s.transport.isPlaying !== prev.transport.isPlaying || s.volume !== prev.volume || s.muted !== prev.muted) send()
        else if (s.transport !== prev.transport) sendSoon()
      }),
      useLyricsStore.subscribe((s, prev) => s.offsets !== prev.offsets && send()),
      useSettingsStore.subscribe((s, prev) => {
        if (s.cozyCompanion !== prev.cozyCompanion || s.cozyCompanionLook !== prev.cozyCompanionLook || s.cozyScene !== prev.cozyScene) send()
      })
    ]
    send()
    return () => {
      if (timer !== null) window.clearTimeout(timer)
      for (const unsubscribe of unsubscribers) unsubscribe()
    }
  }, [open])
}
