import {
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type DragEvent,
  type Ref
} from 'react'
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
import { isRadio } from '@/lib/radio'
import { locale, t } from '@/i18n'

function formatAddedDate(timestamp?: number): string {
  if (timestamp === undefined) return '—'
  return new Date(timestamp).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })
}

/** Custom MIME type used when dragging a track row onto a sidebar playlist. */
export const TRACK_DRAG_MIME = 'application/x-spotitube-track'

/** Lists longer than this mount only the rows near the viewport. */
const VIRTUALIZE_THRESHOLD = 80
const OVERSCAN = 12
const ROW_HEIGHT_NORMAL = 56
const ROW_HEIGHT_COMPACT = 52

export interface TrackListHandle {
  /** Scrolls the track at `index` into view and focuses its row once mounted. */
  scrollToIndex(index: number): void
}

/** Pure helper: [start, end) slice of rows visible in a scrolled container. */
export function computeVisibleRange(
  total: number,
  rowHeight: number,
  scrollOffset: number,
  viewportHeight: number,
  overscan = OVERSCAN
): { start: number; end: number } {
  if (total <= 0 || rowHeight <= 0) return { start: 0, end: 0 }
  const first = Math.floor(Math.max(0, scrollOffset) / rowHeight)
  const visibleCount = Math.ceil(Math.max(viewportHeight, rowHeight) / rowHeight)
  const start = Math.max(0, first - overscan)
  const end = Math.min(total, first + visibleCount + overscan)
  return { start, end }
}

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
  /** When set, rows can be dragged to reorder within this list. */
  onReorder?: (fromIndex: number, toIndex: number) => void
  /** Show the Date added column on wide layouts when tracks carry timestamps. */
  showAddedAt?: boolean
  /** Imperative handle for scrolling to an off-screen row in long virtualized playlists. */
  listRef?: Ref<TrackListHandle>
}

export function TrackList({
  tracks,
  context,
  hybridPlaylistId,
  compact = false,
  queueTracks,
  indexOffset = 0,
  hideHeader = false,
  onPlayTrack,
  onReorder,
  showAddedAt = false,
  listRef
}: TrackListProps) {
  const currentId = usePlayerStore((s) => s.current?.id)
  const isPlaying = useAudioEngineStore((s) => s.transport.isPlaying)
  const playQueue = usePlayerStore((s) => s.playQueue)
  const removeFromHybrid = useLibraryStore((s) => s.removeFromHybrid)
  const [dragFrom, setDragFrom] = useState<number | null>(null)
  const [dropAt, setDropAt] = useState<number | null>(null)

  const rowHeight = compact ? ROW_HEIGHT_COMPACT : ROW_HEIGHT_NORMAL
  const virtualized = tracks.length > VIRTUALIZE_THRESHOLD
  const bodyRef = useRef<HTMLDivElement>(null)
  const [range, setRange] = useState(() => ({ start: 0, end: Math.min(tracks.length, 40) }))

  const findScrollParent = (): HTMLElement | null => {
    let el = bodyRef.current?.parentElement ?? null
    while (el) {
      const overflowY = getComputedStyle(el).overflowY
      if (overflowY === 'auto' || overflowY === 'scroll') return el
      el = el.parentElement
    }
    return null
  }

  useEffect(() => {
    if (!virtualized) return
    const scroller = findScrollParent()
    const body = bodyRef.current
    if (!scroller || !body) return

    let frame = 0
    const measure = (): void => {
      frame = 0
      const listTop = body.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop
      const next = computeVisibleRange(tracks.length, rowHeight, scroller.scrollTop - listTop, scroller.clientHeight)
      setRange((prev) => (prev.start === next.start && prev.end === next.end ? prev : next))
    }
    const schedule = (): void => {
      if (!frame) frame = window.requestAnimationFrame(measure)
    }

    measure()
    scroller.addEventListener('scroll', schedule, { passive: true })
    const resize = new ResizeObserver(schedule)
    resize.observe(scroller)
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      scroller.removeEventListener('scroll', schedule)
      resize.disconnect()
    }
  }, [virtualized, tracks.length, rowHeight])

  useImperativeHandle(
    listRef,
    () => ({
      scrollToIndex(index: number) {
        if (index < 0 || index >= tracks.length) return
        const trackId = tracks[index]?.id
        const body = bodyRef.current
        const scroller = findScrollParent()
        if (virtualized && body && scroller) {
          const listTop = body.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop
          const targetTop = listTop + index * rowHeight - scroller.clientHeight / 2 + rowHeight / 2
          scroller.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' })
          if (trackId) {
            window.setTimeout(() => {
              const row = body.querySelector<HTMLElement>(`[data-track-id="${CSS.escape(trackId)}"]`)
              row?.focus({ preventScroll: true })
            }, 180)
          }
          return
        }
        if (trackId && body) {
          const row = body.querySelector<HTMLElement>(`[data-track-id="${CSS.escape(trackId)}"]`)
          row?.scrollIntoView({ block: 'center', behavior: 'smooth' })
          row?.focus({ preventScroll: true })
        }
      }
    }),
    [tracks, virtualized, rowHeight]
  )

  // Rows get callbacks that never change, so play/pause or a track change re-renders only the
  // two rows whose state changed instead of the whole list. They read the latest props via a ref.
  const latest = useRef({ tracks, queueTracks, indexOffset, context, onPlayTrack, hybridPlaylistId, onReorder, dragFrom, dropAt })
  latest.current = { tracks, queueTracks, indexOffset, context, onPlayTrack, hybridPlaylistId, onReorder, dragFrom, dropAt }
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
  const onRowDragStart = useCallback((index: number) => {
    if (latest.current.onReorder) setDragFrom(index)
  }, [])
  const onRowDragOver = useCallback((index: number, event: DragEvent<HTMLDivElement>) => {
    if (!latest.current.onReorder || latest.current.dragFrom === null) return
    event.preventDefault()
    const rect = event.currentTarget.getBoundingClientRect()
    setDropAt(event.clientY < rect.top + rect.height / 2 ? index : index + 1)
  }, [])
  const onRowDrop = useCallback(() => {
    const { dragFrom: from, dropAt: to, onReorder: reorder } = latest.current
    if (reorder && from !== null && to !== null) {
      const target = to > from ? to - 1 : to
      if (target !== from) reorder(from, target)
    }
    setDragFrom(null)
    setDropAt(null)
  }, [])
  const onRowDragEnd = useCallback(() => {
    setDragFrom(null)
    setDropAt(null)
  }, [])

  const start = virtualized ? Math.min(range.start, tracks.length) : 0
  const end = virtualized ? Math.min(range.end, tracks.length) : tracks.length
  const visible = virtualized ? tracks.slice(start, end) : tracks
  const paddingTop = virtualized ? start * rowHeight : 0
  const paddingBottom = virtualized ? (tracks.length - end) * rowHeight : 0

  return (
    <div role="table" aria-label={context.label} aria-rowcount={tracks.length} className="text-[13px]">
      {!compact && !hideHeader && (
        <div
          role="row"
          className={cx(
            'grid items-center gap-3 border-b border-white/6 px-3 pb-2 text-[11px] font-medium tracking-wider text-zinc-500 uppercase',
            showAddedAt
              ? 'grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,0.7fr)_4.5rem_6.5rem] lg:grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,0.6fr)_7rem_4.5rem_6.5rem]'
              : 'grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,0.7fr)_4.5rem_6.5rem]'
          )}
        >
          <span className="text-right">#</span>
          <span>{t('Title')}</span>
          <span>{t('Album')}</span>
          {showAddedAt && <span className="hidden lg:block">{t('Date added')}</span>}
          <span className="flex justify-end">
            <Clock3 size={13} aria-label={t('Duration')} />
          </span>
          <span />
        </div>
      )}
      <div
        ref={bodyRef}
        role="rowgroup"
        className={compact || hideHeader ? '' : 'pt-1'}
        style={virtualized ? { paddingTop, paddingBottom } : undefined}
      >
        {visible.map((track, offset) => {
          const index = start + offset
          return (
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
              showAddedAt={showAddedAt}
              canReorder={!!onReorder}
              dropIndicator={
                dropAt === index ? 'before' : dropAt === index + 1 && index === tracks.length - 1 ? 'after' : null
              }
              onRowDragStart={onRowDragStart}
              onRowDragOver={onRowDragOver}
              onRowDrop={onRowDrop}
              onRowDragEnd={onRowDragEnd}
            />
          )
        })}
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
  showAddedAt: boolean
  canReorder: boolean
  dropIndicator: 'before' | 'after' | null
  onRowDragStart: (localIndex: number) => void
  onRowDragOver: (localIndex: number, event: DragEvent<HTMLDivElement>) => void
  onRowDrop: () => void
  onRowDragEnd: () => void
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
  hybridPlaylistId,
  showAddedAt,
  canReorder,
  dropIndicator,
  onRowDragStart,
  onRowDragOver,
  onRowDrop,
  onRowDragEnd
}: TrackRowProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const onPlay = (): void => onPlayAt(localIndex, track)
  const onRemove = onRemoveId ? (): void => onRemoveId(track.id) : undefined
  const draggable = !isRadio(track)

  return (
    <div
      role="row"
      aria-rowindex={index + 1}
      tabIndex={0}
      data-track-id={track.id}
      draggable={draggable}
      onDragStart={(e) => {
        if (!draggable) return
        e.dataTransfer.setData(TRACK_DRAG_MIME, JSON.stringify(track))
        e.dataTransfer.effectAllowed = 'copyMove'
        if (canReorder) onRowDragStart(localIndex)
      }}
      onDragOver={canReorder ? (e) => onRowDragOver(localIndex, e) : undefined}
      onDrop={canReorder ? (e) => {
        e.preventDefault()
        onRowDrop()
      } : undefined}
      onDragEnd={canReorder ? onRowDragEnd : undefined}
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
      className={cx(
        'group grid cursor-pointer items-center gap-3 rounded-lg px-3 outline-none transition-colors duration-150 hover:bg-white/[0.06] focus-visible:bg-white/8 focus-visible:ring-1 focus-visible:ring-white/20 focus-visible:ring-inset',
        compact
          ? 'h-[52px] grid-cols-[minmax(0,1fr)_3.5rem_4rem]'
          : showAddedAt
            ? 'h-14 grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,0.7fr)_4.5rem_6.5rem] lg:grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,0.6fr)_7rem_4.5rem_6.5rem]'
            : 'h-14 grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,0.7fr)_4.5rem_6.5rem]',
        active && 'bg-white/[0.07]',
        dropIndicator === 'before' && 'border-t-2 border-spotify',
        dropIndicator === 'after' && 'border-b-2 border-spotify'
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

      {!compact && showAddedAt && (
        <span role="cell" className="hidden truncate text-[12px] text-zinc-500 tabular-nums lg:block">
          {formatAddedDate(track.addedAt)}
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
            compact ? 'h-[52px] grid-cols-[minmax(0,1fr)_3.5rem]' : 'h-14 grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,0.7fr)_4.5rem]'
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
