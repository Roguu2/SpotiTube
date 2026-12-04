import { useEffect } from 'react'
import type { PlaybackSession } from '@core/ipc'
import { useAudioEngineStore } from '@/store/useAudioEngineStore'
import { useHistoryStore } from '@/store/useHistoryStore'
import { usePlayerStore } from '@/store/usePlayerStore'
import { useSettingsStore } from '@/store/useSettingsStore'
import { addListening, countPlay, reportListening } from '@/lib/listeningStats'
import { isRecapPlayback } from '@/lib/recapPlayback'

/** A play counts once this much of the track has been heard (or half of a shorter track). */
const PLAY_THRESHOLD_SECONDS = 30
/** Queue edits are batched; the playhead is saved at most this often while playing. */
const QUEUE_SAVE_DEBOUNCE_MS = 1_000
const POSITION_SAVE_INTERVAL_MS = 5_000
/** Playhead moves longer than this between updates are seeks, not listening. */
const MAX_TICK_SECONDS = 3

function snapshot(): PlaybackSession | null {
  const { queue, order, position, manual, context, shuffle, repeat, current, status, resumeAt } = usePlayerStore.getState()
  if (!current || !order.length) return null
  const currentTime = status === 'idle' ? (resumeAt ?? 0) : useAudioEngineStore.getState().transport.currentTime
  return { queue, order, position, manual, context, shuffle, repeat, currentTime, savedAt: Date.now() }
}

/**
 * Records plays into the listening history, restores the previous run's queue
 * (paused, at the same position) and keeps that saved queue up to date.
 */
export function usePlaybackPersistence(): void {
  useEffect(() => {
    let disposed = false
    let restored = false
    let queueTimer: number | null = null
    let lastPositionSave = 0
    let clearedForSetting = false
    // The queue is large and changes rarely; the playhead is tiny and changes constantly.
    // Only queue changes trigger the full (expensive) save; everything else saves the position.
    let queueDirty = true

    const save = (): void => {
      // The Recap's soundtrack isn't your queue; yours comes back when it closes.
      if (!restored || isRecapPlayback()) return
      const settings = useSettingsStore.getState().settings
      if (!settings) return
      if (!settings.restoreSession) {
        if (!clearedForSetting) void window.electronAPI.history.saveSession(null).catch(() => undefined)
        clearedForSetting = true
        queueDirty = true
        return
      }
      clearedForSetting = false
      const session = snapshot()
      if (!session) return
      lastPositionSave = Date.now()
      if (queueDirty) {
        queueDirty = false
        void window.electronAPI.history.saveSession(session).catch((error: unknown) => {
          queueDirty = true
          console.error('Failed to save playback session:', error)
        })
      } else {
        void window.electronAPI.history.savePosition(session.position, session.currentTime).catch((error: unknown) => {
          console.error('Failed to save playback position:', error)
        })
      }
    }

    const scheduleSave = (): void => {
      if (queueTimer !== null) window.clearTimeout(queueTimer)
      queueTimer = window.setTimeout(() => {
        queueTimer = null
        save()
      }, QUEUE_SAVE_DEBOUNCE_MS)
    }

    void Promise.all([window.electronAPI.settings.get(), window.electronAPI.history.getSession()])
      .then(([settings, session]) => {
        // Never replace a queue the user started while the session was loading.
        if (!disposed && settings.restoreSession && session && !usePlayerStore.getState().current) {
          usePlayerStore.getState().restoreSession(session)
        }
      })
      .catch((error: unknown) => console.error('Failed to restore playback session:', error))
      .finally(() => {
        restored = true
      })
    void useHistoryStore.getState().load()

    const offPlayer = usePlayerStore.subscribe((state, prev) => {
      const queueChanged =
        state.queue !== prev.queue ||
        state.order !== prev.order ||
        state.manual !== prev.manual ||
        state.context !== prev.context ||
        state.shuffle !== prev.shuffle ||
        state.repeat !== prev.repeat
      if (queueChanged) queueDirty = true
      if (queueChanged || state.position !== prev.position || state.resumeAt !== prev.resumeAt) scheduleSave()
    })

    // One history entry per time a track is heard; repeat-one and replays count again.
    let recordedKey: string | null = null
    let playKey: string | null = null
    /** Where the playhead was at the last update, to count only time actually heard (not seeks). */
    let lastTick: { key: string; time: number } | null = null
    const offTransport = useAudioEngineStore.subscribe((state, prev) => {
      const { current, position, status, context } = usePlayerStore.getState()
      const { currentTime, duration, isPlaying } = state.transport
      if (isRecapPlayback()) {
        lastTick = null
        return
      }
      const key = current ? `${position}:${current.id}` : null
      // A new entry, or the same one heard again from the start (repeat-one, replay).
      if (key !== playKey || (recordedKey === key && currentTime < 1)) {
        playKey = key
        recordedKey = null
      }

      // Stations keep their own Recent list in the Radio tab.
      if (current && key && status === 'ready' && recordedKey !== key && current.source !== 'radio') {
        const threshold = duration > 0 ? Math.min(PLAY_THRESHOLD_SECONDS, duration / 2) : PLAY_THRESHOLD_SECONDS
        if (currentTime >= threshold) {
          recordedKey = key
          useHistoryStore.getState().record(current, context)
          countPlay(current)
        }
      }

      if (current && key && status === 'ready' && isPlaying) {
        const heard = lastTick?.key === key ? currentTime - lastTick.time : 0
        if (heard > 0 && heard < MAX_TICK_SECONDS) addListening(current, heard)
        lastTick = { key, time: currentTime }
      } else {
        lastTick = null
      }

      if (prev.transport.isPlaying && !isPlaying) {
        save()
        reportListening()
      }
      else if (isPlaying && Date.now() - lastPositionSave >= POSITION_SAVE_INTERVAL_MS) save()
    })

    const onUnload = (): void => {
      save()
      reportListening()
    }
    window.addEventListener('beforeunload', onUnload)

    return () => {
      disposed = true
      if (queueTimer !== null) window.clearTimeout(queueTimer)
      offPlayer()
      offTransport()
      window.removeEventListener('beforeunload', onUnload)
    }
  }, [])
}
