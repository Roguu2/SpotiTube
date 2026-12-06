import { create } from 'zustand'
import type { Recap } from '@core/ipc'
import type { UnifiedTrack } from '@core/types'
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
  /** A few of your songs for each genre, by the top artists tagged with it. */
  genreSongs: Record<string, UnifiedTrack[]>
  /** The year before, when there is one, to compare with. */
  previous: Recap | null
  /** The Recap plays its soundtrack (your songs) as you go through it. */
  soundOn: boolean

  loadYears(): Promise<void>
  openRecap(year: number): Promise<void>
  close(): void
  toggleSound(): void
}

const SOUND_KEY = 'spotitube.recap.sound'

function storedSoundOn(): boolean {
  try {
    return window.localStorage.getItem(SOUND_KEY) !== 'off'
  } catch {
    return true
  }
}

/** The year a Recap is "the" Recap for: this year in December, last year in January. */
export function seasonYear(now = new Date()): number | null {
  if (now.getMonth() === 11) return now.getFullYear()
  if (now.getMonth() === 0) return now.getFullYear() - 1
  return null
}

/** Songs shown per genre. */
const SONGS_PER_GENRE = 3

async function loadGenres(recap: Recap): Promise<{ genres: string[]; songs: Record<string, UnifiedTrack[]> }> {
  const scores = new Map<string, number>()
  const artists = recap.topArtists.slice(0, GENRE_ARTISTS)
  const tags = await Promise.all(artists.map((a) => window.electronAPI.lyrics.genres(a.name).catch(() => [] as string[])))
  artists.forEach((artist, i) => {
    tags[i].forEach((tag, rank) => {
      // An artist's first tags say the most, and more listening weighs more.
      scores.set(tag, (scores.get(tag) ?? 0) + Math.max(1, artist.minutes) * (1 / (rank + 1)))
    })
  })
  const genres = [...scores]
    .sort((a, b) => b[1] - a[1])
    .slice(0, TOP_GENRES)
    .map(([tag]) => tag)

  // Each genre's songs: the most played songs of the artists tagged with it, your favourite artists first,
  // one song per artist before a second, so a genre isn't all one artist.
  const songs: Record<string, UnifiedTrack[]> = {}
  for (const genre of genres) {
    const tagged = artists.filter((_, i) => tags[i].includes(genre))
    const picked: UnifiedTrack[] = []
    for (let round = 0; round < SONGS_PER_GENRE && picked.length < SONGS_PER_GENRE; round++) {
      for (const artist of tagged) {
        const song = artist.songs?.[round]
        if (song && !picked.some((t) => t.id === song.id)) picked.push(song)
        if (picked.length === SONGS_PER_GENRE) break
      }
    }
    songs[genre] = picked
  }
  return { genres, songs }
}

export const useRecapStore = create<RecapState>((set, get) => ({
  years: [],
  open: false,
  year: null,
  recap: null,
  status: 'idle',
  genres: null,
  genreSongs: {},
  previous: null,
  soundOn: storedSoundOn(),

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
    set({ open: true, year, recap: null, status: 'loading', genres: null, genreSongs: {}, previous: null })
    try {
      const recap = await window.electronAPI.stats.getRecap(year)
      if (get().year !== year) return
      if (!recap) {
        set({ status: 'empty' })
        return
      }
      set({ recap, status: 'ready' })
      void loadGenres(recap).then(({ genres, songs }) => get().year === year && set({ genres, genreSongs: songs }))
      // Only a year that has a Recap: asking about any other would start a file for it.
      void (get().years.length ? Promise.resolve() : get().loadYears())
        .then(() => (get().years.includes(year - 1) ? window.electronAPI.stats.getRecap(year - 1) : null))
        .then((previous) => get().year === year && set({ previous }))
        .catch(() => undefined)
    } catch (error) {
      set({ status: 'error' })
      toast.error(`Couldn't load your Recap: ${error instanceof Error ? error.message : String(error)}`)
    }
  },

  close() {
    set({ open: false })
  },

  toggleSound() {
    const soundOn = !get().soundOn
    set({ soundOn })
    try {
      window.localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off')
    } catch {
      // Remembered for this run only.
    }
  }
}))
