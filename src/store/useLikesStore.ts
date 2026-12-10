import { create } from 'zustand'
import type { UnifiedTrack } from '@core/types'
import { toast } from './useToastStore'
import { useLibraryStore } from './useLibraryStore'
import { useSettingsStore } from './useSettingsStore'
import { errorText } from '@/lib/util'
import { t } from '@/i18n'

interface LikesState {
  /** Track id → true, for the tracks in Liked songs. */
  liked: Record<string, true>
  load(): Promise<void>
  toggle(track: UnifiedTrack): Promise<void>
}

const SERVICE_NAMES = { spotify: 'Spotify', ytmusic: 'YouTube Music' } as const
const LIKED_NAMES = new Set(['Liked songs', 'Liked Songs', 'Liked Music'])

/** The name of the playlist hearts go into, as the toasts call it. */
function likesPlaylistName(): string {
  const id = useSettingsStore.getState().settings?.likesPlaylistId
  // Before 0.20 the setting held a bare SpotiTube playlist id.
  const full = id && !id.includes(':') ? `hybrid:${id}` : id
  const chosen = full ? useLibraryStore.getState().playlists.find((p) => p.id === full) : undefined
  if (!chosen) return t('Liked songs')
  // The services' own like lists have fixed English names.
  return LIKED_NAMES.has(chosen.name) ? t(chosen.name) : chosen.name
}

export const useLikesStore = create<LikesState>((set, get) => ({
  liked: {},

  async load() {
    const ids = await window.electronAPI.likes.getIds()
    set({ liked: Object.fromEntries(ids.map((id) => [id, true as const])) })
  },

  async toggle(track) {
    const on = !get().liked[track.id]
    // Show the heart change at once; the save happens behind it.
    set((s) => {
      const liked = { ...s.liked }
      if (on) liked[track.id] = true
      else delete liked[track.id]
      return { liked }
    })
    try {
      const result = await window.electronAPI.likes.set(track, on)
      const also = result.service ? SERVICE_NAMES[result.service] : null
      if (result.serviceError) {
        const service = track.source === 'spotify' ? 'Spotify' : 'YouTube Music'
        const vars = { service, error: result.serviceError }
        toast.error(on ? t('Liked in SpotiTube, but {service} said: {error}', vars) : t('Unliked in SpotiTube, but {service} said: {error}', vars))
      } else {
        const name = result.fellBack ? t('Liked songs') : likesPlaylistName()
        if (also) toast.success(on ? t('Added to {name} and {service}', { name, service: also }) : t('Removed from {name} and {service}', { name, service: also }))
        else toast.success(on ? t('Added to {name}', { name }) : t('Removed from {name}', { name }))
      }
    } catch (error) {
      void get().load()
      toast.error(t("Couldn't update {name}: {error}", { name: likesPlaylistName(), error: errorText(error) }))
    }
  }
}))

// Likes also change through sync and through editing the Liked songs playlist.
if (typeof window !== 'undefined' && window.electronAPI) {
  window.electronAPI.library.onChanged(() => void useLikesStore.getState().load())
  void useLikesStore.getState().load()
}
