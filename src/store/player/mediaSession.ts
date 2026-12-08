import { artistLine, type UnifiedTrack } from '@core/types'

export function updateMediaSession(track: UnifiedTrack | null): void {
  if (!('mediaSession' in navigator)) return
  if (!track) {
    navigator.mediaSession.metadata = null
    return
  }
  navigator.mediaSession.metadata = new MediaMetadata({
    title: track.title,
    artist: artistLine(track),
    album: track.album?.name ?? '',
    artwork: track.artworkUrl ? [{ src: track.artworkUrl, sizes: '512x512' }] : []
  })
}
