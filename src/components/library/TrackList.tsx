import { memo, useCallback, useRef, useState } from 'react'
import { Clock3, Play, X } from 'lucide-react'
import type { UnifiedTrack } from '@core/types'
import { Artwork } from '@/components/ui/Artwork'
import { EqualizerBars } from '@/components/ui/EqualizerBars'
import { AddToHybridMenu } from './AddToHybridMenu'
import { TrackQueueMenu } from './TrackQueueMenu'
import { AlbumLink, ArtistLinks } from './CatalogLinks'
import { usePlayerStore, type QueueContext } from '@/store/usePlayerStore'
import { useAudioEngineStore } from '@/store/useAudioEngineStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { cx, formatDurationMs } from '@/lib/format'
import { t } from '@/i18n'

interface TrackListProps {
  tracks: UnifiedTrack[]
  context: QueueContext
  /** When set, rows offer "remove from this hybrid playlist". */
  hybridPlaylistId?: string
  compact?: boolean
  /**
   * Set when this list is one section of a longer one: playing a row queues
   * `queueTracks` from `indexOffset + index`, and rows are numbered to match.
   */
  queueTracks?: UnifiedTrack[]
  indexOffset?: number
  /** Hides the column header, for sections after the first. */
  hideHeader?: boolean
  /** Replaces "play this list from here", e.g. search results start a radio from the chosen track. */
  onPlayTrack?: (track: UnifiedTrack) => void
}

export function TrackList({
  tracks,
  context,
  hybridPlaylistId,
  compact = false,
  queueTracks,
  indexOffset = 0,
  hideHeader = false,
  onPlayTrack
}: TrackListProps) {
  const currentId = usePlayerStore((s) => s.current?.id)
  const isPlaying = useAudioEngineStore((s) => s.transport.isPlaying)
  const playQueue = usePlayerStore((s) => s.playQueue)
  const removeFromHybrid = useLibraryStore((s) => s.removeFromHybrid)

  // Rows get callbacks that never change, so play/pause or a track change re-renders only the
  // two rows whose state changed instead of the whole list. They read the latest props via a ref.
  const latest = useRef({ tracks, queueTracks, indexOffset, context, onPlayTrack, hybridPlaylistId })
  latest.current = { tracks, queueTracks, indexOffset, context, onPlayTrack, hybridPlaylistId }
  const playAt = useCallback(
    (index: number, track: UnifiedTrack) => {
      const l = latest.current
      if (l.onPlayTrack) l.onPlayTrack(track)
      else void playQueue(l.queueTracks ?? l.tracks, l.indexOffset + index, l.context)
    },
    [playQueue]
  )
  const remove = useCallback(
    (trackId: string) => {
      const id = latest.current.hybridPlaylistId
      if (id) void removeFromHybrid(id, [trackId])
    },
    [removeFromHybrid]
  )

  return (
    <div role="table" aria-label={context.label} className="text-[13px]">
      {!compact && !hideHeader && (
        <div
          role="row"
          className="grid grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,0.7fr)_4.5rem_6.5rem] items-center gap-3 border-b border-white/6 px-3 pb-2 text-[11px] font-medium tracking-wider text-zinc-500 uppercase"
        >
          <span className="text-right">#</span>
          <span>{t('Title')}</span>
          <span>{t('Album')}</span>
          <span className="flex justify-end">
            <Clock3 size={13} aria-label={t('Duration')} />
          </span>
          <span />
        </div>
      )}
      <div role="rowgroup" className={compact || hideHeader ? '' : 'pt-1'}>
        {tracks.map((track, index) => (
          <TrackRow
            key={`${track.id}:${index}`}
            track={track}
            localIndex={index}
            index={indexOffset + index}
            compact={compact}
            active={track.id === currentId}
            playing={track.id === currentId && isPlaying}
            onPlayAt={playAt}
            onRemoveId={hybridPlaylistId ? remove : undefined}
            hybridPlaylistId={hybridPlaylistId}
          />
        ))}
      </div>
    </div>
  )
}

interface TrackRowProps {
  track: UnifiedTrack
  /** Position within this list (what `onPlayAt` expects); `index` is the displayed number. */
  localIndex: number
  index: number
  compact: boolean
  active: boolean
  playing: boolean
  onPlayAt: (localIndex: number, track: UnifiedTrack) => void
  onRemoveId?: (trackId: string) => void
  hybridPlaylistId?: string
}

const TrackRow = memo(function TrackRow({
  track,
  localIndex,
  index,
  compact,
  active,
  playing,
  onPlayAt,
  onRemoveId,
  hybridPlaylistId
}: TrackRowProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const onPlay = (): void => onPlayAt(localIndex, track)
  const onRemove = onRemoveId ? (): void => onRemoveId(track.id) : undefined

  return (
    <div
      role="row"
      tabIndex={0}
      data-track-id={track.id}
      // One click plays the song; clicks on its buttons and links (and in menus opened from it) do their own thing.
      onClick={(e) => {
        const target = e.target as HTMLElement
        if (!e.currentTarget.contains(target) || target.closest('button, a, input')) return
        onPlay()
      }}
      onKeyDown={(e) => e.key === 'Enter' && onPlay()}
      onContextMenu={(e) => {
        e.preventDefault()
        setMenuOpen(true)
      }}
      // Cheap virtualisation: skip layout/paint for off-screen rows in long playlists.
      style={{ contentVisibility: 'auto', containIntrinsicSize: compact ? 'auto 52px' : 'auto 56px' }}
      className={cx(
        'group grid cursor-pointer items-center gap-3 rounded-lg px-3 outline-none transition-colors duration-150 hover:bg-white/[0.06] focus-visible:bg-white/8 focus-visible:ring-1 focus-visible:ring-white/20 focus-visible:ring-inset',
        compact
          ? 'grid-cols-[minmax(0,1fr)_3.5rem_4rem] py-1.5'
          : 'grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,0.7fr)_4.5rem_6.5rem] py-2',
        active && 'bg-white/[0.07]'
      )}
    >
      {!compact && (
        <span role="cell" className="flex justify-end text-zinc-500 tabular-nums">
          <span className={cx('group-focus-within:hidden group-hover:hidden', active && 'text-spotify')}>
            {active ? <EqualizerBars playing={playing} /> : index + 1}
          </span>
          <button
            type="button"
            aria-label={t('Play {name}', { name: track.title })}
            onClick={onPlay}
            className="hidden text-zinc-100 group-focus-within:inline-flex group-hover:inline-flex"
          >
            <Play size={14} fill="currentColor" />
          </button>
        </span>
      )}

      <div role="cell" className="flex min-w-0 items-center gap-3">
        <div className="relative shrink-0">
          <Artwork src={track.artworkUrl} alt="" className="size-10 transition duration-200 ease-out group-hover:scale-[1.06] group-hover:shadow-lg group-hover:shadow-black/50" />
          {compact && (
            <button
              type="button"
              aria-label={t('Play {name}', { name: track.title })}
              onClick={onPlay}
              className="absolute inset-0 hidden items-center justify-center rounded-md bg-black/55 text-white group-hover:flex"
            >
              <Play size={14} fill="currentColor" />
            </button>
          )}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className={cx('truncate font-medium transition-colors', active ? 'text-spotify' : 'text-zinc-100 group-hover:text-white')}
            >
              {track.title}
            </span>
            {track.explicit && (
              <span className="shrink-0 rounded-sm bg-zinc-600/60 px-1 text-[9px] font-bold text-zinc-300">E</span>
            )}
          </div>
          <div className="flex min-w-0 items-center gap-1.5">
            <ArtistLinks artists={track.artists} className="text-zinc-400" />
          </div>
        </div>
      </div>

      {!compact && (
        <span role="cell" className="min-w-0 truncate text-zinc-400">
          <AlbumLink track={track} />
        </span>
      )}

      <span role="cell" className="text-right text-zinc-400 tabular-nums transition-colors group-hover:text-zinc-200">
        {track.durationMs > 0 ? formatDurationMs(track.durationMs) : null}
      </span>

      <span
        role="cell"
        className={cx(
          'flex items-center justify-end gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100',
          menuOpen && 'opacity-100'
        )}
      >
        <TrackQueueMenu track={track} onPlayNow={onPlay} open={menuOpen} onOpenChange={setMenuOpen} />
        <AddToHybridMenu tracks={[track]} excludePlaylistId={hybridPlaylistId} />
        {onRemove && (
          <button
            type="button"
            aria-label={t('Remove from playlist')}
            title={t('Remove from playlist')}
            onClick={onRemove}
            className="inline-flex size-7 items-center justify-center rounded-full text-zinc-400 transition hover:bg-red-500/15 hover:text-red-300"
          >
            <X size={15} />
          </button>
        )}
      </span>
    </div>
  )
})

/** Placeholder rows shown while a list loads, shaped like the real ones so nothing jumps. */
export function TrackListSkeleton({ rows = 8, compact = false, label = t('Loading tracks') }: { rows?: number; compact?: boolean; label?: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-px">
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          // Fades down the list, so the placeholder reads as "more coming" rather than a wall.
          style={{ opacity: 1 - i / (rows + 2) }}
          className={cx(
            'grid items-center gap-3 px-3',
            compact ? 'grid-cols-[minmax(0,1fr)_3.5rem] py-1.5' : 'grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,0.7fr)_4.5rem] py-2'
          )}
        >
          {!compact && <span className="ml-auto h-3 w-4 animate-pulse rounded bg-white/[0.06]" />}
          <div className="flex min-w-0 items-center gap-3">
            <div className="size-10 shrink-0 animate-pulse rounded-md bg-white/[0.06]" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-3 animate-pulse rounded bg-white/[0.07]" style={{ width: `${45 + ((i * 37) % 35)}%` }} />
              <div className="h-2.5 animate-pulse rounded bg-white/[0.05]" style={{ width: `${25 + ((i * 23) % 25)}%` }} />
            </div>
          </div>
          {!compact && <div className="h-2.5 w-2/3 animate-pulse rounded bg-white/[0.05]" />}
          <span className="ml-auto h-2.5 w-8 animate-pulse rounded bg-white/[0.05]" />
        </div>
      ))}
    </div>
  )
}
