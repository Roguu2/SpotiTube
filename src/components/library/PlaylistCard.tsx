import { useState, type DragEvent } from 'react'
import { motion } from 'framer-motion'
import { Play } from 'lucide-react'
import type { UnifiedPlaylist } from '@core/types'
import { Artwork } from '@/components/ui/Artwork'
import { SourceBadge } from '@/components/ui/SourceBadge'
import { EqualizerBars } from '@/components/ui/EqualizerBars'
import { useAudioEngineStore } from '@/store/useAudioEngineStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { usePlayerStore } from '@/store/usePlayerStore'
import { PLAYLIST_DRAG_MIME } from '@/lib/playlistOrder'
import { cx, formatTrackCount } from '@/lib/format'
import { t } from '@/i18n'

const RING: Record<UnifiedPlaylist['source'], string> = {
  spotify: 'hover:ring-spotify/40',
  ytmusic: 'hover:ring-ytmusic/40',
  hybrid: 'hover:ring-white/25',
  local: 'hover:ring-white/20',
  radio: 'hover:ring-amber-400/40'
}

export function PlaylistCard({ playlist, reorderable = true }: { playlist: UnifiedPlaylist; reorderable?: boolean }) {
  const navigate = useLibraryStore((s) => s.navigate)
  const loadTracks = useLibraryStore((s) => s.loadTracks)
  const reorderPlaylist = useLibraryStore((s) => s.reorderPlaylist)
  const playQueue = usePlayerStore((s) => s.playQueue)
  const isCurrent = usePlayerStore((s) => s.context?.playlistId === playlist.id)
  const audible = useAudioEngineStore((s) => isCurrent && s.transport.isPlaying)
  const [dragging, setDragging] = useState(false)
  const [dropSide, setDropSide] = useState<'before' | 'after' | null>(null)

  const play = async (): Promise<void> => {
    const tracks = await loadTracks(playlist.id)
    await playQueue(tracks, 0, { playlistId: playlist.id, label: playlist.name })
  }

  const onDragStart = (event: DragEvent<HTMLDivElement>): void => {
    event.dataTransfer.setData(PLAYLIST_DRAG_MIME, playlist.id)
    event.dataTransfer.effectAllowed = 'move'
    setDragging(true)
  }

  const onDragOver = (event: DragEvent<HTMLDivElement>): void => {
    if (!reorderable || !event.dataTransfer.types.includes(PLAYLIST_DRAG_MIME)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    const rect = event.currentTarget.getBoundingClientRect()
    const side = event.clientX < rect.left + rect.width / 2 ? 'before' : 'after'
    if (dropSide !== side) setDropSide(side)
  }

  const onDragLeave = (event: DragEvent<HTMLDivElement>): void => {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
    setDropSide(null)
  }

  const onDrop = (event: DragEvent<HTMLDivElement>): void => {
    const side = dropSide
    setDropSide(null)
    if (!reorderable) return
    const fromId = event.dataTransfer.getData(PLAYLIST_DRAG_MIME)
    if (!fromId || fromId === playlist.id) return
    event.preventDefault()
    reorderPlaylist(fromId, playlist.id, side ?? 'before')
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={cx(
        'relative rounded-xl',
        dropSide === 'before' && 'ring-2 ring-spotify',
        dropSide === 'after' && 'ring-2 ring-spotify'
      )}
    >
      <div
        role="button"
        tabIndex={0}
        draggable={reorderable}
        onDragStart={reorderable ? onDragStart : undefined}
        onDragEnd={reorderable ? () => {
          setDragging(false)
          setDropSide(null)
        } : undefined}
        onDragOver={reorderable ? onDragOver : undefined}
        onDragLeave={reorderable ? onDragLeave : undefined}
        onDrop={reorderable ? onDrop : undefined}
        onClick={() => navigate({ kind: 'playlist', playlistId: playlist.id })}
        onKeyDown={(e) => e.key === 'Enter' && navigate({ kind: 'playlist', playlistId: playlist.id })}
        className={cx(
          'group cursor-pointer rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/5 transition duration-200 ease-out hover:-translate-y-1 hover:bg-white/[0.06] hover:shadow-xl hover:shadow-black/40 active:translate-y-0',
          RING[playlist.source],
          isCurrent && 'ring-white/15',
          dragging && 'opacity-40'
        )}
      >
        <div className="relative overflow-hidden rounded-lg shadow-lg shadow-black/40">
          <Artwork
            src={playlist.artworkUrl}
            alt={playlist.name}
            rounded="lg"
            className="aspect-square w-full transition-transform duration-300 ease-out group-hover:scale-105"
          />
          <SourceBadge source={playlist.source} className="absolute top-2 left-2 shadow-md shadow-black/50 backdrop-blur-md" />
          <button
            type="button"
            aria-label={t('Play {name}', { name: playlist.name })}
            onClick={(e) => {
              e.stopPropagation()
              void play()
            }}
            className={cx(
              'absolute right-2 bottom-2 flex size-11 translate-y-2 items-center justify-center rounded-full opacity-0 shadow-xl shadow-black/50 transition-all group-hover:translate-y-0 group-hover:opacity-100 focus-visible:translate-y-0 focus-visible:opacity-100',
              playlist.source === 'ytmusic' ? 'bg-ytmusic text-white' : playlist.source === 'hybrid' ? 'bg-gradient-to-br from-spotify to-ytmusic text-white' : 'bg-spotify text-black'
            )}
          >
            <Play size={18} fill="currentColor" className="translate-x-px" />
          </button>
        </div>
        <div className="mt-3 min-w-0">
          <div className="flex min-w-0 items-center gap-2">
            {isCurrent && <EqualizerBars playing={audible} className="shrink-0 text-spotify" />}
            <span className={cx('truncate text-[14px] font-semibold', isCurrent ? 'text-spotify' : 'text-zinc-100')}>{playlist.name}</span>
          </div>
          <div className="mt-0.5 truncate text-[12.5px] text-zinc-500">
            {playlist.owner ? `${playlist.owner} · ` : ''}
            {formatTrackCount(playlist.trackCount)}
          </div>
        </div>
      </div>
    </motion.div>
  )
}
