import { useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from 'react'
import { useAudioEngineStore } from '@/store/useAudioEngineStore'
import { usePlayerStore } from '@/store/usePlayerStore'
import { cx, formatTime } from '@/lib/format'
import { readStorage, writeStorage } from '@/lib/util'
import { t } from '@/i18n'

const REMAINING_KEY = 'spotitube.showRemaining'
const remainingListeners = new Set<() => void>()
let showRemaining = readStorage(REMAINING_KEY) === '1'

/** Whether the end of the bar shows time left instead of the length; shared by every seek bar and remembered. */
function useShowRemaining(): [boolean, () => void] {
  const value = useSyncExternalStore(
    (listener) => {
      remainingListeners.add(listener)
      return () => remainingListeners.delete(listener)
    },
    () => showRemaining
  )
  const toggle = (): void => {
    showRemaining = !showRemaining
    writeStorage(REMAINING_KEY, showRemaining ? '1' : '0')
    remainingListeners.forEach((l) => l())
  }
  return [value, toggle]
}

/**
 * Seek bar with buffered range and hover preview. Dragging
 * only seeks on release so the stream is not hammered with range requests.
 */
export function SeekBar({ disabled = false, showTimes = true }: { disabled?: boolean; showTimes?: boolean }) {
  const transport = useAudioEngineStore((s) => s.transport)
  const engineSeek = useAudioEngineStore((s) => s.seek)
  // A restored track is not loaded until play is pressed; until then the bar shows and moves its resume point.
  const resumeAt = usePlayerStore((s) => (s.status === 'idle' && s.current ? s.resumeAt : null))
  const resumeDuration = usePlayerStore((s) => (s.current?.durationMs ?? 0) / 1000)
  const setResumeAt = usePlayerStore((s) => s.setResumeAt)
  const live = usePlayerStore((s) => s.current?.source === 'radio')
  const trackRef = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<number | null>(null)
  const [hover, setHover] = useState<number | null>(null)
  const [remaining, toggleRemaining] = useShowRemaining()

  const pending = resumeAt !== null && transport.duration <= 0
  const duration = pending ? resumeDuration : transport.duration
  const currentTime = pending ? resumeAt : transport.currentTime
  const time = drag ?? currentTime
  const seek = pending ? setResumeAt : engineSeek
  const pct = (seconds: number): number => (duration > 0 ? Math.min(100, Math.max(0, (seconds / duration) * 100)) : 0)

  const timeAt = (clientX: number): number => {
    const rect = trackRef.current?.getBoundingClientRect()
    if (!rect || duration <= 0) return 0
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)) * duration
  }

  // The ref is the source of truth: a quick click can deliver pointerup before
  // React has re-rendered with the drag state set by pointerdown.
  const draggingRef = useRef(false)

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (disabled || duration <= 0) return
    event.currentTarget.setPointerCapture?.(event.pointerId)
    draggingRef.current = true
    setDrag(timeAt(event.clientX))
  }
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const at = timeAt(event.clientX)
    setHover(at)
    if (draggingRef.current) setDrag(at)
  }
  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (!draggingRef.current) return
    draggingRef.current = false
    seek(timeAt(event.clientX))
    setDrag(null)
  }

  // A live station has no timeline: show how long you've been listening instead.
  if (live) {
    return (
      <div className="flex w-full items-center gap-2.5 text-[11px] text-zinc-500 tabular-nums">
        {showTimes && <span className="w-10 text-right">{formatTime(transport.currentTime)}</span>}
        <div className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/12" aria-hidden="true">
          <div className="absolute inset-0 bg-gradient-to-r from-red-500/0 via-red-500/45 to-red-500/0 opacity-70" />
        </div>
        {showTimes && <span className="w-10 font-semibold tracking-wider text-red-400">{t('LIVE')}</span>}
      </div>
    )
  }

  return (
    <div className="flex w-full items-center gap-2.5 text-[11px] text-zinc-500 tabular-nums">
      {showTimes && <span className="w-10 text-right">{formatTime(time)}</span>}
      <div
        ref={trackRef}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={t('Seek')}
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(time)}
        aria-valuetext={t('{time} of {duration}', { time: formatTime(time), duration: formatTime(duration) })}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerLeave={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') seek(currentTime + 5)
          if (e.key === 'ArrowLeft') seek(currentTime - 5)
        }}
        className={cx('group relative flex h-4 flex-1 cursor-pointer items-center rounded-sm outline-none', disabled && 'pointer-events-none opacity-50')}
      >
        <div className="relative h-1 w-full overflow-hidden rounded-full bg-white/12 transition-[height] group-hover:h-1.5 group-focus-visible:h-1.5">
          <div
            className="absolute inset-y-0 left-0 bg-white/20"
            style={{ width: `${pct(currentTime + transport.bufferedAhead)}%` }}
          />
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-zinc-100 group-hover:bg-spotify"
            style={{ width: `${pct(time)}%` }}
          />
        </div>
        <div
          className="pointer-events-none absolute size-3 -translate-x-1/2 rounded-full bg-white opacity-0 shadow-md shadow-black/60 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
          style={{ left: `${pct(time)}%` }}
        />
        {hover !== null && duration > 0 && (
          <div
            className="pointer-events-none absolute -top-7 -translate-x-1/2 rounded-md bg-zinc-800 px-1.5 py-0.5 text-[11px] text-zinc-100 shadow-lg"
            style={{ left: `${pct(hover)}%` }}
          >
            {formatTime(hover)}
          </div>
        )}
      </div>
      {showTimes && (
        <button
          type="button"
          onClick={toggleRemaining}
          title={remaining ? t('Show track length') : t('Show time left')}
          className="w-10 rounded text-left transition-colors hover:text-zinc-200"
        >
          {remaining && duration > 0 ? `-${formatTime(Math.max(0, duration - time))}` : formatTime(duration)}
        </button>
      )}
    </div>
  )
}
