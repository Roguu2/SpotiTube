import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ dialog: {} }))
vi.mock('../electron/main/i18n', () => ({ t: (s: string) => s }))
vi.mock('../electron/main/services/store', () => ({ getHybridPlaylists: () => [] }))

import {
  parseExportifyCsv,
  parsePlaylistsJson,
  serializePlaylistM3u,
  serializePlaylistsJson
} from '../electron/main/services/playlistTransfer'

const record = {
  id: 'p1',
  name: 'Road Trip',
  description: 'Mix of both',
  createdAt: 1,
  updatedAt: 2,
  tracks: [
    {
      id: 'spotify:4cOdK2wGLETKBW3PvgPWqT',
      providerId: 'spotify' as const,
      source: 'spotify' as const,
      sourceTrackId: '4cOdK2wGLETKBW3PvgPWqT',
      title: 'Instant Crush',
      artists: [{ id: 'a1', name: 'Daft Punk' }],
      durationMs: 337_000
    },
    {
      id: 'ytmusic:dQw4w9WgXcQ',
      providerId: 'ytmusic' as const,
      source: 'ytmusic' as const,
      sourceTrackId: 'dQw4w9WgXcQ',
      title: 'Track Two',
      artists: [{ id: 'a2', name: 'Artist Two' }],
      durationMs: 210_000,
      streamVideoId: 'dQw4w9WgXcQ'
    }
  ]
}

describe('playlistTransfer', () => {
  it('round-trips playlists through JSON backup format and strips unknown fields', () => {
    const json = serializePlaylistsJson([record])
    const parsed = parsePlaylistsJson(json)
    expect(parsed).toHaveLength(1)
    expect(parsed[0].name).toBe('Road Trip')
    expect(parsed[0].description).toBe('Mix of both')
    expect(parsed[0].tracks).toHaveLength(2)
    expect(parsed[0].tracks[0].title).toBe('Instant Crush')
  })

  it('rejects invalid JSON or foreign backup schemas', () => {
    expect(() => parsePlaylistsJson('not json')).toThrow()
    expect(() => parsePlaylistsJson(JSON.stringify({ format: 'other', playlists: [] }))).toThrow()
    expect(() => parsePlaylistsJson(JSON.stringify({ format: 'spotitube-playlists', playlists: [] }))).toThrow()
  })

  it('serializes a playlist to standard M3U8 with external URLs', () => {
    const m3u = serializePlaylistM3u(record)
    expect(m3u).toContain('#EXTM3U')
    expect(m3u).toContain('#PLAYLIST:Road Trip')
    expect(m3u).toContain('#EXTINF:337,Daft Punk - Instant Crush')
    expect(m3u).toContain('https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT')
    expect(m3u).toContain('https://music.youtube.com/watch?v=dQw4w9WgXcQ')
  })

  it('parses Exportify Spotify CSV files with quoted fields, multiple artists, ISRCs and Added At dates', () => {
    const csv = [
      '\uFEFFTrack URI,Track Name,Album Name,Artist Name(s),Duration (ms),Explicit,ISRC,Album Image URL,Added At',
      'spotify:track:4cOdK2wGLETKBW3PvgPWqT,"Instant Crush, Pt. 1","Random Access Memories","Daft Punk; Julian Casablancas",337000,false,USQX91300108,https://i.scdn.co/image/1,2024-03-15T18:22:10Z',
      'spotify:track:2takcwOaAZWiXQijPHIx7B,"Time ""Live""",The Dark Side of the Moon,Pink Floyd,413000,true,GBAYE0601498,,'
    ].join('\r\n')

    const parsed = parseExportifyCsv(csv, 'my_favorites.csv')
    expect(parsed.name).toBe('my favorites')
    expect(parsed.tracks).toHaveLength(2)
    expect(parsed.tracks[0]).toMatchObject({
      id: 'spotify:4cOdK2wGLETKBW3PvgPWqT',
      title: 'Instant Crush, Pt. 1',
      isrc: 'USQX91300108',
      durationMs: 337000,
      artworkUrl: 'https://i.scdn.co/image/1',
      addedAt: Date.parse('2024-03-15T18:22:10Z')
    })
    expect(parsed.tracks[0].artists.map((a) => a.name)).toEqual(['Daft Punk', 'Julian Casablancas'])
    expect(parsed.tracks[1].title).toBe('Time "Live"')
    expect(parsed.tracks[1].explicit).toBe(true)
    expect(parsed.tracks[1].addedAt).toBeUndefined()
  })
})
