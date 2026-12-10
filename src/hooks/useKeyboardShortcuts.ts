import { useEffect } from 'react'
import { useAudioEngineStore } from '@/store/useAudioEngineStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { useLikesStore } from '@/store/useLikesStore'
import { usePlayerStore } from '@/store/usePlayerStore'
import { useSettingsStore } from '@/store/useSettingsStore'
import { isRadio } from '@/lib/radio'

/** The focused element, if the event came from one (keys can also target the window or document). */
function targetElement(event: KeyboardEvent): HTMLElement | null {
  return event.target instanceof HTMLElement ? event.target : null
}

function isTyping(el: HTMLElement | null): boolean {
  if (!el) return false
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)
}

/**
 * Space play/pause · ←/→ seek 5 s · Ctrl+←/→ previous/next · ↑/↓ volume ·
 * M mute · H like · S shuffle · R repeat · Alt+← (or mouse back) navigate back ·
 * Ctrl+F find/search · Ctrl+E queue · Ctrl+L lyrics · Ctrl+Shift+M mini player ·
 * Ctrl+Shift+C cozy mode · Ctrl+, settings · ? shortcuts cheat sheet.
 */
export function useKeyboardShortcuts(): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      const mod = event.ctrlKey || event.metaKey
      const engine = useAudioEngineStore.getState()
      const player = usePlayerStore.getState()

      if (event.altKey && !mod && event.key === 'ArrowLeft') {
        event.preventDefault()
        useLibraryStore.getState().back()
        return
      }

      if (mod && event.key.toLowerCase() === 'f') {
        event.preventDefault()
        // Inside a playlist, Ctrl+F finds in that playlist; elsewhere it opens Search.
        const filter = document.querySelector<HTMLInputElement>('[data-playlist-filter]')
        if (filter) {
          filter.focus()
          filter.select()
        } else {
          useLibraryStore.getState().navigate({ kind: 'search' })
        }
        return
      }
      if (mod && event.key.toLowerCase() === 'e') {
        event.preventDefault()
        useSettingsStore.getState().toggleQueue()
        return
      }
      if (mod && event.shiftKey && event.key.toLowerCase() === 'c') {
        event.preventDefault()
        const settings = useSettingsStore.getState()
        if (!settings.miniMode) void settings.setCozyMode(!settings.cozyMode)
        return
      }
      if (mod && event.shiftKey && event.key.toLowerCase() === 'm') {
        event.preventDefault()
        const settings = useSettingsStore.getState()
        void settings.setMiniMode(!settings.miniMode)
        return
      }
      // The mini player and cozy mode have no queue drawer or Now playing view to open.
      const { miniMode, cozyMode } = useSettingsStore.getState()
      if (mod && (miniMode || cozyMode) && ['l', 'e'].includes(event.key.toLowerCase())) {
        event.preventDefault()
        return
      }
      if (mod && event.key.toLowerCase() === 'l') {
        event.preventDefault()
        if (usePlayerStore.getState().current || useSettingsStore.getState().nowPlayingOpen) {
          useSettingsStore.getState().toggleNowPlaying()
        }
        return
      }
      if (mod && event.key === ',') {
        event.preventDefault()
        useSettingsStore.getState().setSettingsOpen(true)
        return
      }

      // Everything below is for the focused window only, never while typing or on a focused control.
      const target = targetElement(event)
      if (isTyping(target) || target?.getAttribute('role') === 'slider') return

      if (!mod && !event.altKey && event.key === '?') {
        event.preventDefault()
        const settings = useSettingsStore.getState()
        settings.setShortcutsOpen(!settings.shortcutsOpen)
        return
      }

      if (!engine.hydrated) return

      switch (event.key) {
        case ' ':
          if (target?.tagName === 'BUTTON') return
          event.preventDefault()
          void player.togglePlay()
          break
        case 'ArrowRight':
          event.preventDefault()
          if (mod) void player.next()
          else player.seek(player.currentTime() + 5)
          break
        case 'ArrowLeft':
          event.preventDefault()
          if (mod) void player.previous()
          else player.seek(player.currentTime() - 5)
          break
        case 'ArrowUp':
          event.preventDefault()
          engine.setVolume(Math.min(1, engine.volume + 0.05))
          break
        case 'ArrowDown':
          event.preventDefault()
          engine.setVolume(Math.max(0, engine.volume - 0.05))
          break
        case 'm':
        case 'M':
          if (!mod && !event.altKey) engine.toggleMute()
          break
        case 'h':
        case 'H':
          if (!mod && !event.altKey && player.current && !isRadio(player.current)) {
            void useLikesStore.getState().toggle(player.current)
          }
          break
        case 's':
        case 'S':
          if (!mod && !event.altKey && player.current) player.toggleShuffle()
          break
        case 'r':
        case 'R':
          if (!mod && !event.altKey && player.current) player.cycleRepeat()
          break
      }
    }

    // Side mouse "Back" button navigates back in the library view history.
    const onMouseUp = (event: MouseEvent): void => {
      if (event.button === 3) {
        event.preventDefault()
        useLibraryStore.getState().back()
      }
    }

    window.addEventListener('keydown', onKey)
    window.addEventListener('mouseup', onMouseUp)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mouseup', onMouseUp)
    }
  }, [])
}
