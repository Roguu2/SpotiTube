import { create } from 'zustand'
import type { Recap } from '@core/ipc'
import { reportListening } from '@/lib/listeningStats'
import { useSettingsStore } from './useSettingsStore'
import { toast } from './useToastStore'

/** Top artists asked about for genres (MusicBrainz answers about one a second). */
const GENRE_ARTISTS = 8
const TOP_GENRES = 5

interface RecapState {
  /** Years with enough listening for a Recap, newest first. */
  years: number[]
  open: boolean
  year: number | null
  recap: Recap | null
  status: 'idle' | 'loading' | 'ready' | 'empty' | 'error'
  /** Most listened genres, from the top artists' MusicBrainz tags; null while loading. */
  genres: string[] | null

  loadYears(): Promise<void>
  openRecap(year: number): Promise<void>
  close(): void
}

/** The year a Recap is "the" Recap for: this year in December, last year in January. */
export function seasonYear(now = new Date()): number | null {
  if (now.getMonth() === 11) return now.getFullYear()
  if (now.getMonth() === 0) return now.getFullYear() - 1
  return null
}

async function loadGenres(recap: Recap): Promise<string[]> {
  const scores = new Map<string, number>()
  const artists = recap.topArtists.slice(0, GENRE_ARTISTS)
  const tags = await Promise.all(artists.map((a) => window.electronAPI.lyrics.genres(a.name).catch(() => [] as string[])))
  artists.forEach((artist, i) => {
    tags[i].forEach((tag, rank) => {
      // An artist's first tags say the most, and more listening weighs more.
      scores.set(tag, (scores.get(tag) ?? 0) + Math.max(1, artist.minutes) * (1 / (rank + 1)))
    })
  })
  return [...scores]
    .sort((a, b) => b[1] - a[1])
    .slice(0, TOP_GENRES)
    .map(([tag]) => tag)
}

export const useRecapStore = create<RecapState>((set, get) => ({
  years: [],
  open: false,
  year: null,
  recap: null,
  status: 'idle',
  genres: null,

  async loadYears() {
    try {
      set({ years: await window.electronAPI.stats.getYears() })
    } catch {
      set({ years: [] })
    }
  },

  async openRecap(year) {
    // Count what's been heard just now, too.
    reportListening()
    useSettingsStore.getState().toggleNowPlaying(false)
    set({ open: true, year, recap: null, status: 'loading', genres: null })
    try {
      const recap = await window.electronAPI.stats.getRecap(year)
      if (get().year !== year) return
      if (!recap) {
        set({ status: 'empty' })
        return
      }
      set({ recap, status: 'ready' })
      void loadGenres(recap).then((genres) => get().year === year && set({ genres }))
    } catch (error) {
      set({ status: 'error' })
      toast.error(`Couldn't load your Recap: ${error instanceof Error ? error.message : String(error)}`)
    }
  },

  close() {
    set({ open: false })
  }
}))
