import { create } from 'zustand'
import type { UpdateState } from '@core/ipc'
import { toast } from './useToastStore'
import { t } from '@/i18n'

interface UpdateStoreState {
  update: UpdateState | null
  /** The last check was started by the user (so "you're up to date" is worth saying). */
  manualCheck: boolean
  /** Subscribes to update events (returns the unsubscribe) and loads the current state in the background. */
  init(): () => void
  check(): Promise<void>
  download(): Promise<void>
  install(): Promise<void>
}

export const useUpdateStore = create<UpdateStoreState>((set, get) => ({
  update: null,
  manualCheck: false,

  init() {
    const off = window.electronAPI.updates.onStateChange((update) => {
      const previous = get().update
      set({ update })
      if (update.status === 'downloaded' && previous?.status !== 'downloaded') {
        toast.success(t('SpotiTube {version} is ready — restart to update', { version: update.version ?? '' }))
      }
      if (get().manualCheck && update.status === 'not-available') {
        toast.info(t("You're on the latest version ({version})", { version: update.currentVersion }))
        set({ manualCheck: false })
      }
      if (get().manualCheck && update.status === 'error') set({ manualCheck: false })
    })
    window.electronAPI.updates
      .getState()
      .then((update) => set({ update }))
      .catch((error: unknown) => console.error('Failed to read update state:', error))
    return off
  },

  async check() {
    set({ manualCheck: true })
    set({ update: await window.electronAPI.updates.check() })
  },

  async download() {
    set({ update: await window.electronAPI.updates.download() })
  },

  async install() {
    await window.electronAPI.updates.install()
  }
}))
