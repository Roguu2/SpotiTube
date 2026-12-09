import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode
} from 'react'
import { GripHorizontal, Info, ListMusic, Maximize2, Minimize2, PanelRightOpen, PictureInPicture2 } from 'lucide-react'
import { getEmbedPlayer } from '@/audio/YouTubeEmbedPlayer'
import { SourceIcon } from '@/components/ui/SourceBadge'
import { useSettingsStore } from '@/store/useSettingsStore'
import { useEmbedLayoutStore, type EmbedCorner, type EmbedSize } from '@/store/useEmbedLayoutStore'
import { cx } from '@/lib/format'
import { t } from '@/i18n'
import { QUEUE_PANEL_WIDTH } from '@/components/queue/QueuePanel'
import { EMBED_DOCKED_VIDEO_HEIGHT, EMBED_HEADER_HEIGHT, useEmbedActive } from './EmbedSlots'

export { EmbedDockSlot, EmbedQueueSlot, useEmbedActive } from './EmbedSlots'

/** Video viewport per size. YouTube requires at least 200×200 px for embedded players. */
const VIDEO: Record<EmbedSize, { width: number; height: number }> = {
  compact: { width: 200, height: 200 },
  normal: { width: 356, height: 200 },
  large: { width: 480, height: 270 }
}
const GAP = 12
const TITLEBAR_HEIGHT = 44
const PLAYER_BAR_HEIGHT = 88
const SIDEBAR_WIDTH = 256
const SLOT_POLL_MS = 250

/**
 * Hosts YouTube's official player. YouTube requires the player to stay visible
 * (at least 200×200 px), so it cannot be hidden; instead it finds a spot where it
 * covers nothing: the bottom of the queue while that is open, else the bottom of
 * the sidebar. It can also be dragged out to
 * float in a corner. The host is fixed-position and stays mounted for the app's
 * lifetime because moving an iframe in the DOM reloads it; it glides between spots.
 */
export function EmbedMiniPlayer() {
  const hostRef = useRef<HTMLDivElement>(null)
  const active = useEmbedActive()
  const queueOpen = useSettingsStore((s) => s.queueOpen)
  const toggleQueue = useSettingsStore((s) => s.toggleQueue)
  const { floating, corner, size, dockSlot, dockFits, queueSlot, stageSlot, setLayout, cycleSize } = useEmbedLayoutStore()
  const [slotRect, setSlotRect] = useState<DOMRect | null>(null)
  // The Now playing view gives the player a big spot of its own; otherwise it docks under
  // the queue while that is open, else in the sidebar (unless dragged out to float).
  const slot = stageSlot ?? (floating ? null : queueOpen ? queueSlot : dockSlot)
  const staged = stageSlot !== null
  const [drag, setDrag] = useState<{ startX: number; startY: number; dx: number; dy: number } | null>(null)

  useEffect(() => {
    if (hostRef.current) getEmbedPlayer().attach(hostRef.current)
  }, [])

  // Follow the slot while docked or staged (window resizes, content changes around it).
  useEffect(() => {
    if (!slot) {
      setSlotRect(null)
      return
    }
    let last = ''
    const measure = (): void => {
      const rect = slot.getBoundingClientRect()
      // Re-render only when the slot actually moved or resized.
      const key = `${rect.left},${rect.top},${rect.width},${rect.height}`
      if (key === last) return
      last = key
      setSlotRect(rect)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(slot)
    observer.observe(document.body)
    window.addEventListener('resize', measure)
    // Content around the slot can move it without resizing anything (a longer title, say),
    // which no observer reports: a cheap position check catches that.
    const poll = window.setInterval(measure, SLOT_POLL_MS)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
      window.clearInterval(poll)
    }
  }, [slot])

  const isStaged = staged && slotRect !== null
  const isDocked = !staged && !floating && slotRect !== null
  // A window too short for the sidebar dock, with the queue closed: wait, compact, in the
  // corner the queue opens from, with a button that moves the player into the queue.
  const isWaiting = !staged && !floating && !queueOpen && !dockFits

  // With no room in the sidebar, the queue is the player's home: open it once when YouTube
  // playback needs it. If the user closes it again, respect that until playback leaves YouTube.
  const autoOpened = useRef(false)
  useEffect(() => {
    if (!active) {
      autoOpened.current = false
      return
    }
    // Once the player has been in the queue, closing the queue is the user's call.
    if (queueOpen) autoOpened.current = true
    if (isWaiting && !autoOpened.current) {
      autoOpened.current = true
      toggleQueue(true)
    }
  }, [active, isWaiting, queueOpen, toggleQueue])
  // Staged or docked, the 1 px frame sits inside the slot so the player lines up with it exactly.
  const video = isStaged
    ? { width: slotRect.width - 2, height: slotRect.height - 2 }
    : isDocked
      ? { width: slotRect.width - 2, height: EMBED_DOCKED_VIDEO_HEIGHT }
      : VIDEO[isWaiting ? 'compact' : size]

  const position: CSSProperties =
    isStaged || isDocked
      ? { left: slotRect.left, top: slotRect.top }
      : {
          ...(isWaiting || corner.endsWith('right')
            ? { right: GAP + (queueOpen ? QUEUE_PANEL_WIDTH : 0) }
            : { left: SIDEBAR_WIDTH + GAP }),
          ...(isWaiting || corner.startsWith('bottom') ? { bottom: PLAYER_BAR_HEIGHT + GAP } : { top: TITLEBAR_HEIGHT + GAP })
        }

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if ((event.target as HTMLElement).closest('button')) return
    event.currentTarget.setPointerCapture(event.pointerId)
    setDrag({ startX: event.clientX, startY: event.clientY, dx: 0, dy: 0 })
  }
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (!drag) return
    setDrag({ ...drag, dx: event.clientX - drag.startX, dy: event.clientY - drag.startY })
  }
  const onPointerUp = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>): void => {
      if (!drag) return
      setDrag(null)
      // A click without movement is not a drag.
      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 6) return
      // Dropping on the sidebar or the queue docks the player; anywhere else snaps to the nearest corner.
      if (event.clientX < SIDEBAR_WIDTH || (queueOpen && event.clientX > window.innerWidth - QUEUE_PANEL_WIDTH)) {
        setLayout({ floating: false })
        return
      }
      const contentMidX = (SIDEBAR_WIDTH + window.innerWidth - (queueOpen ? QUEUE_PANEL_WIDTH : 0)) / 2
      const vertical = event.clientY < window.innerHeight / 2 ? 'top' : 'bottom'
      const horizontal = event.clientX < contentMidX ? 'left' : 'right'
      setLayout({ floating: true, corner: `${vertical}-${horizontal}` as EmbedCorner })
    },
    [drag, setLayout, queueOpen]
  )

  return (
    <div
      aria-hidden={!active}
      style={{
        ...position,
        // The frame is exactly as wide as the video; the header truncates to fit (compact is 200 px).
        width: video.width + 2,
        ...(drag ? { transform: `translate(${drag.dx}px, ${drag.dy}px)` } : {})
      }}
      className={cx(
        'fixed z-30 overflow-hidden border bg-black shadow-2xl',
        // Docked, it is one more card in the panel (like Now playing in the queue); floating, it lifts off.
        isStaged
          ? 'rounded-2xl border-white/8 shadow-black/60'
          : isDocked
            ? 'rounded-xl border-white/6 shadow-none'
            : 'rounded-xl border-white/10 shadow-black/70',
        !drag && 'transition-[opacity,transform,top,left,right,bottom,width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
        drag && 'cursor-grabbing shadow-black/90 ring-2 ring-white/20',
        active ? 'opacity-100' : 'pointer-events-none translate-y-4 opacity-0'
      )}
    >
      {!isStaged && (
        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          title={t('Drag to move — drop on the sidebar or the queue to dock')}
          style={{ height: EMBED_HEADER_HEIGHT }}
          className={cx(
            'flex min-w-0 touch-none items-center gap-1.5 border-b border-white/8 bg-surface-raised px-2 text-[11px] text-zinc-400 select-none',
            drag ? 'cursor-grabbing' : 'cursor-grab'
          )}
        >
          <GripHorizontal size={13} className="shrink-0 text-zinc-600" />
          <SourceIcon source="ytmusic" size={12} className="shrink-0 text-ytmusic-text" />
          <span className="truncate font-medium text-zinc-300">{t('YouTube player')}</span>
          <span
            className="flex shrink-0 cursor-help items-center"
            title={t(
              "YouTube currently doesn't let apps stream full tracks directly, so this track plays through YouTube's official player. YouTube requires the player to stay visible; it sits under the queue or in the sidebar, or drag it out to float."
            )}
          >
            <Info size={12} />
          </span>
          <div className="ml-auto flex shrink-0 items-center">
            {isWaiting && (
              <HeaderButton label={t('Move into the queue')} onClick={() => toggleQueue(true)}>
                <ListMusic size={13} />
              </HeaderButton>
            )}
            {floating && (
              <HeaderButton label={size === 'large' ? t('Compact player') : t('Larger player')} onClick={cycleSize}>
                {size === 'large' ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              </HeaderButton>
            )}
            <HeaderButton
              label={floating ? t('Dock beside the music') : t('Float over the window')}
              onClick={() => setLayout({ floating: !floating })}
            >
              {floating ? <PanelRightOpen size={13} /> : <PictureInPicture2 size={13} />}
            </HeaderButton>
          </div>
        </div>
      )}
      <div
        ref={hostRef}
        style={{ width: video.width, height: video.height }}
        className={cx(!drag && 'transition-[width,height] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]')}
      />
    </div>
  )
}

function HeaderButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="rounded p-1 text-zinc-500 transition-colors hover:bg-white/8 hover:text-zinc-200"
    >
      {children}
    </button>
  )
}
