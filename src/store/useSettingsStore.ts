import { create } from 'zustand'
import type { AppInfo, AppSettings, AppSettingsPatch, AuthStatus, MiniSize } from '@core/ipc'
import { toast } from './useToastStore'
import { isCompanionId, isCompanionLook, type CompanionId, type CompanionLook } from '@/components/cozy/Companion'
import { isSceneChoice, type SceneChoice } from '@/components/cozy/scenes'
import { errorText, readStorage, writeStorage } from '@/lib/util'
import { t } from '@/i18n'

const QUEUE_KEY = 'spotitube.queueOpen'
const MINI_SIZE_KEY = 'spotitube.miniSize'
const COZY_COMPANION_KEY = 'spotitube.cozyCompanion'
const COZY_SCENE_KEY = 'spotitube.cozyScene'
const COZY_LOOK_KEY = 'spotitube.cozyCompanionLook'

/** A remembered choice, or `fallback` when there is none, it's unknown, or storage is blocked. */
function readStored<T extends string>(key: string, valid: (value: unknown) => value is T, fallback: T): T {
  const value = readStorage(key)
  return valid(value) ? value : fallback
}

function readMiniSize(): MiniSize {
  return readStorage(MINI_SIZE_KEY) === 'large' ? 'large' : 'compact'
}

function readQueueOpen(): boolean {
  return readStorage(QUEUE_KEY) === '1'
}

interface SettingsState {
  appInfo: AppInfo | null
  settings: AppSettings | null
  auth: AuthStatus | null
  connecting: 'spotify' | 'ytmusic' | null
  queueOpen: boolean
  settingsOpen: boolean
  shortcutsOpen: boolean
  importLinkOpen: boolean
  /** Full-screen Now playing view with lyrics. */
  nowPlayingOpen: boolean
  /** The window is the small always-on-top player. */
  miniMode: boolean
  miniSize: MiniSize
  /** The whole window as cozy mode (a calm screen for a second monitor). */
  cozyMode: boolean
  /** Who keeps you company in cozy mode's corner. */
  cozyCompanion: CompanionId
  /** Smooth and stylised, or pixel art. */
  cozyCompanionLook: CompanionLook
  /** Where your own companion picture loads from; null when you haven't picked one. */
  cozyCompanionImage: string | null
  /** Cozy mode's scene, or 'auto' to follow the genre of what's playing. */
  cozyScene: SceneChoice

  load(): Promise<void>
  update(patch: AppSettingsPatch): Promise<void>
  refreshAuth(): Promise<void>
  connectSpotify(): Promise<void>
  disconnectSpotify(): Promise<void>
  connectYouTubeMusic(cookie: string): Promise<boolean>
  disconnectYouTubeMusic(): Promise<void>
  toggleQueue(open?: boolean): void
  setSettingsOpen(open: boolean): void
  setShortcutsOpen(open: boolean): void
  setImportLinkOpen(open: boolean): void
  toggleNowPlaying(open?: boolean): void
  setMiniMode(enabled: boolean): Promise<void>
  setMiniSize(size: MiniSize): Promise<void>
  setCozyMode(enabled: boolean): Promise<void>
  setCozyCompanion(companion: CompanionId): void
  setCozyCompanionLook(look: CompanionLook): void
  loadCozyCompanionImage(): Promise<void>
  /** Opens a file dialog and, if you pick an image, makes it your companion. */
  pickCozyCompanionImage(): Promise<void>
  clearCozyCompanionImage(): Promise<void>
  setCozyScene(scene: SceneChoice): void
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  appInfo: null,
  settings: null,
  auth: null,
  connecting: null,
  queueOpen: readQueueOpen(),
  settingsOpen: false,
  shortcutsOpen: false,
  importLinkOpen: false,
  nowPlayingOpen: false,
  miniMode: false,
  miniSize: readMiniSize(),
  cozyMode: false,
  cozyCompanion: readStored(COZY_COMPANION_KEY, isCompanionId, 'girl'),
  cozyCompanionLook: readStored(COZY_LOOK_KEY, isCompanionLook, 'stylized'),
  cozyCompanionImage: null,
  cozyScene: readStored(COZY_SCENE_KEY, isSceneChoice, 'auto'),

  async load() {
    // The app renders nothing until this succeeds, so a hiccup at startup is retried, not left blank.
    for (let attempt = 1; ; attempt++) {
      try {
        const [appInfo, settings, auth] = await Promise.all([
          window.electronAPI.app.getInfo(),
          window.electronAPI.settings.get(),
          window.electronAPI.auth.getStatus()
        ])
        set({ appInfo, settings, auth })
        return
      } catch (error) {
        if (attempt >= 3) {
          toast.error(t('Could not load settings: {error}', { error: errorText(error) }))
          return
        }
        await new Promise((resolve) => window.setTimeout(resolve, 1000 * attempt))
      }
    }
  },

  async update(patch) {
    try {
      const settings = await window.electronAPI.settings.update(patch)
      set({ settings })
      if (patch.spotifyClientId !== undefined) await get().refreshAuth()
    } catch (error) {
      toast.error(t('Could not save settings: {error}', { error: errorText(error) }))
    }
  },

  async refreshAuth() {
    try {
      set({ auth: await window.electronAPI.auth.getStatus() })
    } catch (error) {
      console.error('Failed to refresh account status:', error)
    }
  },

  async connectSpotify() {
    set({ connecting: 'spotify' })
    try {
      const auth = await window.electronAPI.auth.connectSpotify()
      set({ auth })
      toast.success(
        auth.spotify.displayName
          ? t('{service} connected as {name}', { service: 'Spotify', name: auth.spotify.displayName })
          : t('{service} connected', { service: 'Spotify' })
      )
    } catch (error) {
      toast.error(errorText(error))
    } finally {
      set({ connecting: null })
    }
  },

  async disconnectSpotify() {
    set({ auth: await window.electronAPI.auth.disconnectSpotify() })
    toast.info(t('{service} disconnected', { service: 'Spotify' }))
  },

  async connectYouTubeMusic(cookie) {
    set({ connecting: 'ytmusic' })
    try {
      const auth = await window.electronAPI.auth.connectYouTubeMusic(cookie)
      set({ auth })
      toast.success(
        auth.ytmusic.displayName
          ? t('{service} connected as {name}', { service: 'YouTube Music', name: auth.ytmusic.displayName })
          : t('{service} connected', { service: 'YouTube Music' })
      )
      return true
    } catch (error) {
      toast.error(errorText(error))
      return false
    } finally {
      set({ connecting: null })
    }
  },

  async disconnectYouTubeMusic() {
    set({ auth: await window.electronAPI.auth.disconnectYouTubeMusic() })
    toast.info(t('{service} disconnected', { service: 'YouTube Music' }))
  },

  async setMiniMode(enabled) {
    // Switch the layout before the window shrinks, so the full layout is never squeezed into it.
    if (enabled) {
      if (document.fullscreenElement) await document.exitFullscreen()
      set({ miniMode: true, nowPlayingOpen: false, cozyMode: false })
    }
    set({ miniMode: await window.electronAPI.window.setMini(enabled, get().miniSize) })
  },

  async setCozyMode(enabled) {
    if (enabled && get().miniMode) await get().setMiniMode(false)
    if (!enabled && document.fullscreenElement) await document.exitFullscreen()
    set({ cozyMode: enabled, nowPlayingOpen: false })
  },

  setCozyCompanion(companion) {
    set({ cozyCompanion: companion })
    writeStorage(COZY_COMPANION_KEY, companion)
  },

  async loadCozyCompanionImage() {
    try {
      set({ cozyCompanionImage: await window.electronAPI.cozy.getCompanionImage() })
    } catch {
      // No picture to show; the other companions still work.
    }
  },

  async pickCozyCompanionImage() {
    try {
      const url = await window.electronAPI.cozy.pickCompanionImage()
      if (!url) return
      set({ cozyCompanionImage: url })
      get().setCozyCompanion('custom')
    } catch (error) {
      toast.error(t("Couldn't use that picture: {error}", { error: errorText(error) }))
    }
  },

  async clearCozyCompanionImage() {
    try {
      await window.electronAPI.cozy.clearCompanionImage()
      set({ cozyCompanionImage: null })
      if (get().cozyCompanion === 'custom') get().setCozyCompanion('girl')
    } catch (error) {
      toast.error(t("Couldn't remove the picture: {error}", { error: errorText(error) }))
    }
  },

  setCozyCompanionLook(look) {
    set({ cozyCompanionLook: look })
    writeStorage(COZY_LOOK_KEY, look)
  },

  setCozyScene(scene) {
    set({ cozyScene: scene })
    writeStorage(COZY_SCENE_KEY, scene)
  },

  async setMiniSize(size) {
    set({ miniSize: size })
    writeStorage(MINI_SIZE_KEY, size)
    if (get().miniMode) await window.electronAPI.window.setMini(true, size)
  },

  toggleNowPlaying(open) {
    set({ nowPlayingOpen: open ?? !get().nowPlayingOpen })
  },

  toggleQueue(open) {
    const queueOpen = open ?? !get().queueOpen
    set({ queueOpen })
    writeStorage(QUEUE_KEY, queueOpen ? '1' : '0')
  },

  setSettingsOpen(settingsOpen) {
    set({ settingsOpen })
  },

  setShortcutsOpen(shortcutsOpen) {
    set({ shortcutsOpen })
  },

  setImportLinkOpen(importLinkOpen) {
    set({ importLinkOpen })
  }
}))
