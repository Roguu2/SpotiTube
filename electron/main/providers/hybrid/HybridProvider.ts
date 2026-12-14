import { randomUUID } from 'node:crypto'
import {
  artistLine,
  makePlaylistId,
  type IMusicProvider,
  type UnifiedPlaylist,
  type UnifiedTrack
} from '@core/types'
import { getHybridPlaylists, saveHybridPlaylists, type HybridPlaylistRecord } from '../../services/store'
import { gradientArtwork } from '../demo/artwork'
import { likesTarget } from '../../services/likesTarget'
import { t } from '../../i18n'

const MAX_NAME_LENGTH = 100
/** The playlist hearts go into. Fixed, so every synced computer agrees on it. */
export const LIKED_PLAYLIST_ID = 'liked'

function cleanName(name: string): string {
  const trimmed = name.trim().slice(0, MAX_NAME_LENGTH)
  if (!trimmed) throw new Error(t('Playlist name cannot be empty'))
  return trimmed
}

/**
 * Local playlists that mix tracks from any source. Tracks are stored as full
 * snapshots so they keep working (and keep their source badge) offline.
 */
export class HybridProvider implements IMusicProvider {
  readonly id = 'hybrid' as const
  readonly displayName = 'SpotiTube Hybrid'

  /** Streams are resolved by the track's original provider. */
  constructor(private readonly resolveOriginal: (track: UnifiedTrack) => Promise<string>) {}

  isAuthenticated(): boolean {
    return true
  }

  async getPlaylists(): Promise<UnifiedPlaylist[]> {
    return getHybridPlaylists().map(toUnified)
  }

  async getPlaylistTracks(playlistId: string): Promise<UnifiedTrack[]> {
    return this.find(playlistId).tracks
  }

  async searchTracks(query: string): Promise<UnifiedTrack[]> {
    const q = query.toLowerCase()
    const seen = new Set<string>()
    return getHybridPlaylists()
      .flatMap((p) => p.tracks)
      .filter((t) => `${t.title} ${artistLine(t)}`.toLowerCase().includes(q))
      .filter((t) => (seen.has(t.id) ? false : (seen.add(t.id), true)))
  }

  resolveStreamUrl(track: UnifiedTrack): Promise<string> {
    return this.resolveOriginal(track)
  }

  create(name: string, description?: string): UnifiedPlaylist {
    const now = Date.now()
    const record: HybridPlaylistRecord = {
      id: randomUUID(),
      name: cleanName(name),
      description: description?.trim() || undefined,
      createdAt: now,
      updatedAt: now,
      tracks: []
    }
    saveHybridPlaylists([...getHybridPlaylists(), record])
    return toUnified(record)
  }

  rename(sourcePlaylistId: string, name: string): UnifiedPlaylist {
    return this.mutate(sourcePlaylistId, (record) => ({ ...record, name: cleanName(name) }))
  }

  delete(sourcePlaylistId: string): void {
    this.find(sourcePlaylistId)
    saveHybridPlaylists(getHybridPlaylists().filter((p) => p.id !== sourcePlaylistId))
  }

  /** Appends the tracks, or inserts them at `at` (used to undo a removal in place). */
  addTracks(sourcePlaylistId: string, tracks: UnifiedTrack[], at?: number, preserveAddedAt = false): UnifiedPlaylist {
    return this.mutate(sourcePlaylistId, (record) => {
      const existing = new Set(record.tracks.map((t) => t.id))
      const now = Date.now()
      // Keep original dates when importing, undoing a removal, or cloning a full playlist into an empty one.
      const keepDate = preserveAddedAt || at !== undefined || (record.tracks.length === 0 && tracks.length > 1)
      // Hybrid playlists only reference real catalog tracks, never other hybrids.
      const additions = tracks
        .filter((t) => t.providerId !== 'hybrid' && !existing.has(t.id))
        .map((t, i) => ({ ...t, addedAt: keepDate && t.addedAt !== undefined ? t.addedAt : now + i }))
      const index = Math.min(at ?? record.tracks.length, record.tracks.length)
      return { ...record, tracks: [...record.tracks.slice(0, index), ...additions, ...record.tracks.slice(index)] }
    })
  }

  removeTracks(sourcePlaylistId: string, trackIds: string[]): UnifiedPlaylist {
    const remove = new Set(trackIds)
    return this.mutate(sourcePlaylistId, (record) => ({
      ...record,
      tracks: record.tracks.filter((t) => !remove.has(t.id))
    }))
  }

  reorderTrack(sourcePlaylistId: string, fromIndex: number, toIndex: number): UnifiedPlaylist {
    return this.mutate(sourcePlaylistId, (record) => {
      if (fromIndex < 0 || fromIndex >= record.tracks.length || fromIndex === toIndex) return record
      const target = Math.min(Math.max(0, toIndex), record.tracks.length - 1)
      const tracks = [...record.tracks]
      const [moved] = tracks.splice(fromIndex, 1)
      tracks.splice(target, 0, moved)
      return { ...record, tracks }
    })
  }

  /**
   * The SpotiTube playlist hearts go into: your own one picked in Settings while it still exists,
   * otherwise the built-in Liked songs (also where hearts land that a Spotify or YouTube target can't hold).
   */
  likesPlaylistId(): string {
    const target = likesTarget()
    return target?.kind === 'own' && getHybridPlaylists().some((p) => p.id === target.id) ? target.id : LIKED_PLAYLIST_ID
  }

  /** Ids of the tracks in the hearts playlist. */
  likedTrackIds(): string[] {
    const id = this.likesPlaylistId()
    return getHybridPlaylists().find((p) => p.id === id)?.tracks.map((t) => t.id) ?? []
  }

  /** Hearts or un-hearts a track: Liked songs is created on the first like, newest likes first. */
  setLiked(track: UnifiedTrack, liked: boolean): void {
    const playlists = getHybridPlaylists()
    const targetId = this.likesPlaylistId()
    const record = playlists.find((p) => p.id === targetId)
    const stamped: UnifiedTrack = { ...track, addedAt: Date.now() }
    if (!record) {
      if (!liked) return
      // createdAt 0 keeps it first in the list on every computer.
      const created: HybridPlaylistRecord = {
        id: LIKED_PLAYLIST_ID,
        name: 'Liked songs',
        description: 'Songs you ♥ in SpotiTube',
        createdAt: 0,
        updatedAt: Date.now(),
        tracks: [stamped]
      }
      saveHybridPlaylists([created, ...playlists])
      return
    }
    const has = record.tracks.some((t) => t.id === track.id)
    if (has === liked) return
    this.mutate(targetId, (r) => ({
      ...r,
      tracks: liked ? [stamped, ...r.tracks] : r.tracks.filter((t) => t.id !== track.id)
    }))
  }

  private find(sourcePlaylistId: string): HybridPlaylistRecord {
    const record = getHybridPlaylists().find((p) => p.id === sourcePlaylistId)
    if (!record) throw new Error(t('Playlist not found'))
    return record
  }

  private mutate(
    sourcePlaylistId: string,
    update: (record: HybridPlaylistRecord) => HybridPlaylistRecord
  ): UnifiedPlaylist {
    let updated: HybridPlaylistRecord | undefined
    const playlists = getHybridPlaylists().map((p) => {
      if (p.id !== sourcePlaylistId) return p
      updated = { ...update(p), updatedAt: Date.now() }
      return updated
    })
    if (!updated) throw new Error(t('Playlist not found'))
    saveHybridPlaylists(playlists)
    return toUnified(updated)
  }
}

function toUnified(record: HybridPlaylistRecord): UnifiedPlaylist {
  return {
    id: makePlaylistId('hybrid', record.id),
    providerId: 'hybrid',
    source: 'hybrid',
    sourcePlaylistId: record.id,
    name: record.name,
    description: record.description,
    owner: 'You',
    artworkUrl: record.tracks.find((t) => t.artworkUrl)?.artworkUrl ?? gradientArtwork(record.id, record.name),
    trackCount: record.tracks.length,
    editable: true
  }
}
