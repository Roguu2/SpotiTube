import { app } from 'electron'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { ListeningEntry, Recap, RecapArtist } from '@core/ipc'
import type { UnifiedTrack } from '@core/types'
import { getPlays } from './historyStore'
import { cleanTrack, isTrack } from './validate'

/**
 * A year of listening, for the end-of-year Recap. Listening history keeps only
 * the last 500 plays, so a year needs its own tallies: per song, artist and
 * station, per day and per hour. One file per year, written at most every
 * half minute and when the app quits.
 */
interface TrackTally {
  track: UnifiedTrack
  plays: number
  seconds: number
}

interface YearStats {
  version: 1
  year: number
  /** Song plays and seconds (stations are counted apart). */
  plays: number
  seconds: number
  radioSeconds: number
  tracks: Record<string, TrackTally>
  artists: Record<string, { name: string; plays: number; seconds: number }>
  stations: Record<string, { track: UnifiedTrack; seconds: number }>
  /** Seconds per local day, "2026-07-14". */
  days: Record<string, number>
  /** Seconds per hour of the day. */
  hours: number[]
  firstPlay: { trackId: string; at: number } | null
}

const SAVE_DELAY_MS = 30_000
/** A report covering more than this is a clock jump or a bug, not listening. */
const MAX_ENTRY_SECONDS = 15 * 60
const MAX_ENTRIES = 50
const TOP = 10
/** 0-indexed month when the year's Recap comes out (December); listening from here on is not counted into the Recap. */
export const RECAP_CUTOFF_MONTH = 11

/** Returns true if a timestamp falls in the Recap counting window (January–November). */
export function isCountedForRecap(at: number | Date): boolean {
  return new Date(at).getMonth() < RECAP_CUTOFF_MONTH
}

const years = new Map<number, YearStats>()
const dirty = new Set<number>()
let saveTimer: NodeJS.Timeout | null = null

const folder = (): string => join(app.getPath('userData'), 'stats')
const fileOf = (year: number): string => join(folder(), `${year}.json`)

function empty(year: number): YearStats {
  return {
    version: 1,
    year,
    plays: 0,
    seconds: 0,
    radioSeconds: 0,
    tracks: {},
    artists: {},
    stations: {},
    days: {},
    hours: Array.from({ length: 24 }, () => 0),
    firstPlay: null
  }
}

function dayKey(date: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function artistKey(name: string): string {
  return name.trim().toLowerCase()
}

/** Adds listening that happened at `at` to its year. */
function add(stats: YearStats, track: UnifiedTrack, seconds: number, plays: number, at: number): void {
  const when = new Date(at)
  if (track.source === 'radio') {
    stats.radioSeconds += seconds
    const station = (stats.stations[track.id] ??= { track, seconds: 0 })
    station.track = track
    station.seconds += seconds
  } else {
    stats.seconds += seconds
    stats.plays += plays
    const tally = (stats.tracks[track.id] ??= { track, plays: 0, seconds: 0 })
    tally.track = track
    tally.plays += plays
    tally.seconds += seconds
    for (const artist of track.artists) {
      if (!artist.name?.trim()) continue
      const entry = (stats.artists[artistKey(artist.name)] ??= { name: artist.name, plays: 0, seconds: 0 })
      entry.plays += plays
      entry.seconds += seconds
    }
    if (plays > 0 && (!stats.firstPlay || at < stats.firstPlay.at)) stats.firstPlay = { trackId: track.id, at }
  }
  const day = dayKey(when)
  stats.days[day] = (stats.days[day] ?? 0) + seconds
  stats.hours[when.getHours()] += seconds
}

function read(year: number): YearStats | null {
  try {
    const stats = JSON.parse(readFileSync(fileOf(year), 'utf8')) as YearStats
    return stats.version === 1 && stats.year === year ? stats : null
  } catch {
    return null
  }
}

/**
 * A year this version hasn't counted yet starts from the listening history it
 * still has (up to six months), so the first Recap isn't empty.
 */
function fromHistory(year: number): YearStats {
  const stats = empty(year)
  for (const play of getPlays()) {
    if (new Date(play.playedAt).getFullYear() !== year || !isCountedForRecap(play.playedAt) || !isTrack(play.track)) continue
    // History knows a play happened, not for how long: count the song's length.
    const seconds = Math.min(MAX_ENTRY_SECONDS, Math.max(30, (play.track.durationMs || 180_000) / 1000))
    add(stats, play.track, seconds, 1, play.playedAt)
  }
  return stats
}

function load(year: number): YearStats {
  let stats = years.get(year)
  if (stats) return stats
  stats = read(year) ?? fromHistory(year)
  years.set(year, stats)
  if (!existsSync(fileOf(year))) markDirty(year)
  return stats
}

function markDirty(year: number): void {
  dirty.add(year)
  saveTimer ??= setTimeout(flushStats, SAVE_DELAY_MS)
}

/** Writes changed years to disk (aside and renamed, so a crash never leaves half a file). */
export function flushStats(): void {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = null
  if (!dirty.size) return
  mkdirSync(folder(), { recursive: true })
  for (const year of dirty) {
    const stats = years.get(year)
    if (!stats) continue
    try {
      writeFileSync(`${fileOf(year)}.tmp`, JSON.stringify(stats))
      renameSync(`${fileOf(year)}.tmp`, fileOf(year))
    } catch (error) {
      console.error(`Failed to save ${year} listening stats:`, error)
    }
  }
  dirty.clear()
}

export function recordListening(input: unknown): void {
  if (!Array.isArray(input)) throw new TypeError('Invalid listening report')
  const now = Date.now()
  // Once the Recap comes out in December, freeze that year's stats so December listening doesn't change it.
  if (!isCountedForRecap(now)) return
  const year = new Date(now).getFullYear()
  const stats = load(year)
  for (const entry of input.slice(0, MAX_ENTRIES) as Partial<ListeningEntry>[]) {
    if (!isTrack(entry?.track)) continue
    const seconds = typeof entry.seconds === 'number' && Number.isFinite(entry.seconds) ? Math.min(MAX_ENTRY_SECONDS, Math.max(0, entry.seconds)) : 0
    const plays = Number.isInteger(entry.plays) && (entry.plays as number) > 0 ? Math.min(entry.plays as number, 20) : 0
    if (!seconds && !plays) continue
    add(stats, cleanTrack(entry.track), seconds, plays, now)
  }
  markDirty(year)
}

export function getRecapYears(): number[] {
  const found = new Set<number>([new Date().getFullYear()])
  try {
    for (const name of readdirSync(folder())) {
      const match = /^(\d{4})\.json$/.exec(name)
      if (match) found.add(Number(match[1]))
    }
  } catch {
    // No stats yet.
  }
  return [...found].filter((year) => hasListening(load(year))).sort((a, b) => b - a)
}

function hasListening(stats: YearStats): boolean {
  return stats.seconds + stats.radioSeconds >= 60
}

const minutes = (seconds: number): number => Math.round(seconds / 60)

function longestStreak(days: string[]): number {
  const sorted = [...days].sort()
  let best = 0
  let run = 0
  let previous: number | null = null
  for (const day of sorted) {
    const [y, m, d] = day.split('-').map(Number)
    const time = Date.UTC(y, m - 1, d)
    run = previous !== null && time - previous === 86_400_000 ? run + 1 : 1
    best = Math.max(best, run)
    previous = time
  }
  return best
}

export function getRecap(year: unknown): Recap | null {
  if (!Number.isInteger(year) || (year as number) < 2000 || (year as number) > 3000) throw new TypeError('Invalid year')
  const stats = load(year as number)
  if (!hasListening(stats)) return null

  const tracks = Object.values(stats.tracks).sort((a, b) => b.plays - a.plays || b.seconds - a.seconds)
  // An artist's picture is the cover of their most played song.
  const coverOf = new Map<string, string>()
  // Each artist's most played songs, for the Recap to play one of theirs.
  const songsOf = new Map<string, UnifiedTrack[]>()
  for (const tally of tracks) {
    for (const artist of tally.track.artists) {
      const key = artistKey(artist.name ?? '')
      if (!key) continue
      if (tally.track.artworkUrl && !coverOf.has(key)) coverOf.set(key, tally.track.artworkUrl)
      const songs = songsOf.get(key) ?? []
      if (songs.length < 3 && tally.plays > 0) songsOf.set(key, [...songs, tally.track])
    }
  }
  const topArtists: RecapArtist[] = Object.entries(stats.artists)
    .sort(([, a], [, b]) => b.seconds - a.seconds || b.plays - a.plays)
    .slice(0, TOP)
    .map(([key, artist]) => ({
      name: artist.name,
      plays: artist.plays,
      minutes: minutes(artist.seconds),
      ...(coverOf.has(key) ? { artworkUrl: coverOf.get(key) } : {}),
      songs: songsOf.get(key) ?? []
    }))

  const dayEntries = Object.entries(stats.days).filter(([day, seconds]) => {
    const month = Number(day.slice(5, 7))
    return seconds > 0 && month >= 1 && month <= RECAP_CUTOFF_MONTH
  })
  const biggest = dayEntries.sort((a, b) => b[1] - a[1])[0]
  const peak = stats.hours.reduce((best, seconds, hour) => (seconds > stats.hours[best] ? hour : best), 0)
  const months = Array.from({ length: RECAP_CUTOFF_MONTH }, () => 0)
  for (const [day, seconds] of dayEntries) months[Number(day.slice(5, 7)) - 1] += seconds
  const first = stats.firstPlay ? stats.tracks[stats.firstPlay.trackId] : undefined
  const leap = new Date(stats.year, 1, 29).getMonth() === 1
  const days = Array.from({ length: leap ? 366 : 365 }, () => 0)
  const startOfYear = Date.UTC(stats.year, 0, 1)
  for (const [day, seconds] of dayEntries) {
    const [y, m, d] = day.split('-').map(Number)
    const index = Math.round((Date.UTC(y, m - 1, d) - startOfYear) / 86_400_000)
    if (index >= 0 && index < days.length) days[index] += seconds / 60
  }

  return {
    year: stats.year,
    minutes: minutes(stats.seconds + stats.radioSeconds),
    songMinutes: minutes(stats.seconds),
    radioMinutes: minutes(stats.radioSeconds),
    plays: stats.plays,
    uniqueTracks: tracks.filter((t) => t.plays > 0).length,
    uniqueArtists: Object.values(stats.artists).filter((a) => a.plays > 0).length,
    topTracks: tracks
      .filter((t) => t.plays > 0)
      .slice(0, TOP)
      .map((t) => ({ track: t.track, plays: t.plays, minutes: minutes(t.seconds) })),
    topArtists,
    topStations: Object.values(stats.stations)
      .sort((a, b) => b.seconds - a.seconds)
      .slice(0, 5)
      .filter((s) => s.seconds >= 60)
      .map((s) => ({ track: s.track, minutes: minutes(s.seconds) })),
    biggestDay: biggest ? { date: biggest[0], minutes: minutes(biggest[1]) } : null,
    longestStreak: longestStreak(dayEntries.map(([day]) => day)),
    peakHour: stats.hours.some((s) => s > 0) ? peak : null,
    months: months.map(minutes),
    days: days.map((m) => Math.round(m * 10) / 10),
    hours: stats.hours.map(minutes),
    firstTrack: first && stats.firstPlay ? { track: first.track, at: stats.firstPlay.at } : null
  }
}
