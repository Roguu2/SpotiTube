import { dialog } from 'electron'
import { readFile, stat, writeFile } from 'node:fs/promises'
import { basename } from 'node:path'
import type { ExportResult, ImportResult } from '@core/ipc'
import { artistLine, makeTrackId, type UnifiedTrack } from '@core/types'
import { trackExternalUrl } from '@core/url'
import type { HybridProvider } from '../providers/hybrid/HybridProvider'
import { getHybridPlaylists, type HybridPlaylistRecord } from './store'
import { cleanTrack, isTrack } from './validate'
import { t } from '../i18n'

const MAX_IMPORT_BYTES = 20 * 1024 * 1024
const MAX_IMPORT_PLAYLISTS = 200
const MAX_IMPORT_TRACKS = 5_000

export interface ExportedPlaylist {
  name: string
  description?: string
  tracks: UnifiedTrack[]
}

export interface PlaylistBackup {
  format: 'spotitube-playlists'
  version: 1
  exportedAt: string
  playlists: ExportedPlaylist[]
}

function safeFileName(name: string): string {
  const cleaned = name
    // eslint-disable-next-line no-control-regex -- stripping control characters from filenames
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
  return cleaned || 'spotitube-playlist'
}

export function serializePlaylistsJson(records: HybridPlaylistRecord[]): string {
  const backup: PlaylistBackup = {
    format: 'spotitube-playlists',
    version: 1,
    exportedAt: new Date().toISOString(),
    playlists: records.map((r) => ({
      name: r.name,
      ...(r.description ? { description: r.description } : {}),
      tracks: r.tracks
    }))
  }
  return JSON.stringify(backup, null, 2)
}

export function serializePlaylistM3u(record: HybridPlaylistRecord): string {
  const lines = ['#EXTM3U', `#PLAYLIST:${record.name.replace(/[\r\n]+/g, ' ')}`]
  for (const track of record.tracks) {
    const seconds = track.durationMs > 0 ? Math.round(track.durationMs / 1000) : -1
    const label = `${artistLine(track)} - ${track.title}`.replace(/[\r\n]+/g, ' ').trim()
    lines.push(`#EXTINF:${seconds},${label}`)
    lines.push(trackExternalUrl(track) ?? track.id)
  }
  return `${lines.join('\n')}\n`
}

export function parsePlaylistsJson(raw: string): ExportedPlaylist[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new Error(t('That file is not a valid SpotiTube playlist backup'))
  }
  const doc = parsed as Partial<PlaylistBackup> | null
  if (!doc || typeof doc !== 'object' || doc.format !== 'spotitube-playlists' || !Array.isArray(doc.playlists)) {
    throw new Error(t('That file is not a valid SpotiTube playlist backup'))
  }
  const result: ExportedPlaylist[] = []
  for (const item of doc.playlists.slice(0, MAX_IMPORT_PLAYLISTS)) {
    const p = item as Partial<ExportedPlaylist> | null
    if (!p || typeof p !== 'object' || typeof p.name !== 'string' || !p.name.trim() || !Array.isArray(p.tracks)) {
      continue
    }
    const tracks = p.tracks
      .slice(0, MAX_IMPORT_TRACKS)
      .filter(isTrack)
      .filter((tr) => tr.providerId !== 'hybrid')
      .map(cleanTrack)
    result.push({
      name: p.name.trim().slice(0, 100),
      ...(typeof p.description === 'string' && p.description.trim() ? { description: p.description.trim().slice(0, 500) } : {}),
      tracks
    })
  }
  if (!result.length) throw new Error(t('No playlists found in that backup file'))
  return result
}

/** RFC-4180 CSV parser handling quoted fields, escaped quotes and CRLF/LF line endings. */
function parseCsvRows(raw: string): string[][] {
  const text = raw.replace(/^\uFEFF/, '')
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      if (row.some((cell) => cell.trim() !== '')) rows.push(row)
      row = []
      field = ''
    } else {
      field += ch
    }
  }
  row.push(field)
  if (row.some((cell) => cell.trim() !== '')) rows.push(row)
  return rows
}

/** Parses a Spotify CSV playlist export (e.g. Exportify) into a SpotiTube playlist. */
export function parseExportifyCsv(raw: string, fallbackName: string): ExportedPlaylist {
  const rows = parseCsvRows(raw)
  if (rows.length < 2) throw new Error(t('No tracks found in that CSV file'))

  const headers = rows[0].map((h) => h.trim().toLowerCase())
  const col = (...names: string[]): number => headers.findIndex((h) => names.includes(h))

  const titleCol = col('track name', 'title', 'name', 'song')
  const artistCol = col('artist name(s)', 'artist name', 'artists', 'artist')
  const uriCol = col('track uri', 'spotify uri', 'uri', 'track id', 'id')
  const albumCol = col('album name', 'album')
  const durationCol = col('duration (ms)', 'track duration (ms)', 'duration_ms', 'duration')
  const explicitCol = col('explicit')
  const isrcCol = col('isrc')
  const imageCol = col('album image url', 'artwork url', 'image url')
  const addedAtCol = col('added at', 'added_at', 'date added', 'added')

  if (titleCol < 0) throw new Error(t('That CSV file is missing a “Track Name” column'))

  const tracks: UnifiedTrack[] = []
  for (let i = 1; i < rows.length && tracks.length < MAX_IMPORT_TRACKS; i++) {
    const r = rows[i]
    const title = r[titleCol]?.trim()
    if (!title) continue
    const rawArtists = artistCol >= 0 ? (r[artistCol] ?? '').trim() : ''
    const artistNames = rawArtists
      ? (rawArtists.includes(';') ? rawArtists.split(';') : rawArtists.split(',')).map((a) => a.trim()).filter(Boolean)
      : []
    const rawUri = uriCol >= 0 ? (r[uriCol] ?? '').trim() : ''
    const uriMatch = /spotify:track:([A-Za-z0-9]+)/i.exec(rawUri)
    const sourceTrackId = uriMatch?.[1] || (/^[A-Za-z0-9]{16,32}$/.test(rawUri) ? rawUri : `csv-${i}-${title.slice(0, 24)}`)
    const albumName = albumCol >= 0 ? (r[albumCol] ?? '').trim() : ''
    const durationRaw = durationCol >= 0 ? Number(r[durationCol]) : 0
    const durationMs = Number.isFinite(durationRaw) && durationRaw > 0 ? Math.round(durationRaw) : 0
    const artwork = imageCol >= 0 ? (r[imageCol] ?? '').trim() : ''
    const artworkUrl = artwork.startsWith('https://') ? artwork : undefined
    const isrc = isrcCol >= 0 ? (r[isrcCol] ?? '').trim() || undefined : undefined
    const explicit = explicitCol >= 0 ? /^true|1|yes$/i.test((r[explicitCol] ?? '').trim()) : undefined
    const rawAddedAt = addedAtCol >= 0 ? (r[addedAtCol] ?? '').trim() : ''
    const parsedAddedAt = rawAddedAt ? Date.parse(rawAddedAt) : Number.NaN
    const addedAt = Number.isFinite(parsedAddedAt) && parsedAddedAt > 0 ? parsedAddedAt : undefined

    tracks.push({
      id: makeTrackId('spotify', sourceTrackId),
      providerId: 'spotify',
      source: 'spotify',
      sourceTrackId,
      title,
      artists: artistNames.map((name) => ({ id: name, name })),
      ...(albumName ? { album: { id: albumName, name: albumName, ...(artworkUrl ? { artworkUrl } : {}) } } : {}),
      durationMs,
      ...(artworkUrl ? { artworkUrl } : {}),
      ...(isrc ? { isrc } : {}),
      ...(explicit !== undefined ? { explicit } : {}),
      ...(addedAt !== undefined ? { addedAt } : {})
    })
  }

  if (!tracks.length) throw new Error(t('No tracks found in that CSV file'))
  const name = fallbackName.replace(/\.csv$/i, '').replace(/[_]+/g, ' ').trim().slice(0, 100) || 'Imported playlist'
  return { name, tracks }
}

export async function exportHybridPlaylists(
  sourcePlaylistId?: string,
  format: 'json' | 'm3u' = 'json'
): Promise<ExportResult> {
  const all = getHybridPlaylists()
  const records = sourcePlaylistId ? all.filter((p) => p.id === sourcePlaylistId) : all
  if (!records.length) throw new Error(sourcePlaylistId ? t('Playlist not found') : t('No playlists to export'))

  const isM3u = format === 'm3u' && records.length === 1
  const date = new Date().toISOString().slice(0, 10)
  const defaultPath =
    records.length === 1
      ? `${safeFileName(records[0].name)}.${isM3u ? 'm3u8' : 'json'}`
      : `spotitube-playlists-${date}.json`

  const { canceled, filePath } = await dialog.showSaveDialog({
    title: t('Export playlists'),
    defaultPath,
    filters: isM3u
      ? [{ name: 'M3U8 playlist', extensions: ['m3u8', 'm3u'] }]
      : [{ name: 'SpotiTube JSON', extensions: ['json'] }]
  })
  if (canceled || !filePath) return { saved: false, playlistCount: 0 }

  const content = isM3u ? serializePlaylistM3u(records[0]) : serializePlaylistsJson(records)
  await writeFile(filePath, content, 'utf8')
  return { saved: true, playlistCount: records.length }
}

export async function importHybridPlaylists(hybrid: HybridProvider): Promise<ImportResult> {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: t('Import playlists'),
    properties: ['openFile'],
    filters: [
      { name: 'SpotiTube JSON / Spotify CSV', extensions: ['json', 'csv'] },
      { name: 'SpotiTube JSON', extensions: ['json'] },
      { name: 'CSV (Exportify)', extensions: ['csv'] }
    ]
  })
  if (canceled || !filePaths[0]) return { canceled: true, importedCount: 0, trackCount: 0 }

  const filePath = filePaths[0]
  const info = await stat(filePath)
  if (info.size > MAX_IMPORT_BYTES) throw new Error(t('That backup file is too large (over 20 MB)'))

  const raw = await readFile(filePath, 'utf8')
  const imported = filePath.toLowerCase().endsWith('.csv')
    ? [parseExportifyCsv(raw, basename(filePath))]
    : parsePlaylistsJson(raw)
  const existingByName = new Map(getHybridPlaylists().map((p) => [p.name.toLowerCase(), p]))

  let trackCount = 0
  for (const item of imported) {
    const match = existingByName.get(item.name.toLowerCase())
    if (match) {
      const before = match.tracks.length
      const updated = hybrid.addTracks(match.id, item.tracks, undefined, true)
      trackCount += Math.max(0, updated.trackCount - before)
    } else {
      const created = hybrid.create(item.name, item.description)
      if (item.tracks.length) hybrid.addTracks(created.sourcePlaylistId, item.tracks, undefined, true)
      trackCount += item.tracks.length
    }
  }
  return { canceled: false, importedCount: imported.length, trackCount }
}
