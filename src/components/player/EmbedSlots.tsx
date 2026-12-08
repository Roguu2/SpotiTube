import { useEffect, type RefObject } from 'react'
import { useAudioEngineStore } from '@/store/useAudioEngineStore'
import { useEmbedLayoutStore } from '@/store/useEmbedLayoutStore'
import { useSettingsStore } from '@/store/useSettingsStore'

/** Height of the YouTube player's header strip (drag handle and buttons). */
export const EMBED_HEADER_HEIGHT = 30
/** Video height wherever the player is docked. YouTube requires at least 200×200 px. */
export const EMBED_DOCKED_VIDEO_HEIGHT = 200
/** The sidebar dock's height with its margins. */
const DOCK_OUTER_HEIGHT = EMBED_HEADER_HEIGHT + EMBED_DOCKED_VIDEO_HEIGHT + 24
/** Keep at least about one playlist row visible above the docked player. */
const MIN_LIST_HEIGHT = 56

export function useEmbedActive(): boolean {
  return useAudioEngineStore((s) => s.backend === 'embed' && s.transport.src !== null)
}

/**
 * Space at the bottom of the queue panel for the YouTube player, so it covers nothing.
 * Rendered only while the official player is in use and not floating.
 */
export function EmbedQueueSlot() {
  const active = useEmbedActive()
  const floating = useEmbedLayoutStore((s) => s.floating)
  const setQueueSlot = useEmbedLayoutStore((s) => s.setQueueSlot)

  if (!active || floating) return null
  return (
    // pr-5 lines it up with the cards above, which sit left of the queue's scrollbar.
    <div className="shrink-0 pt-3 pr-5 pb-4 pl-3">
      <div
        ref={setQueueSlot}
        aria-hidden="true"
        style={{ height: EMBED_HEADER_HEIGHT + EMBED_DOCKED_VIDEO_HEIGHT }}
        className="rounded-xl"
      />
    </div>
  )
}

/**
 * Space at the bottom of the sidebar for the YouTube player while the queue is closed.
 * Rendered only while the official player is in use and not floating.
 */
export function EmbedDockSlot() {
  const active = useEmbedActive()
  const floating = useEmbedLayoutStore((s) => s.floating)
  const queueOpen = useSettingsStore((s) => s.queueOpen)
  const dockFits = useEmbedLayoutStore((s) => s.dockFits)
  const setDockSlot = useEmbedLayoutStore((s) => s.setDockSlot)

  if (!active || floating || queueOpen || !dockFits) return null
  return (
    <div
      ref={setDockSlot}
      data-embed-dock=""
      aria-hidden="true"
      style={{ height: EMBED_HEADER_HEIGHT + EMBED_DOCKED_VIDEO_HEIGHT }}
      className="mx-3 mt-3 mb-3 shrink-0 rounded-xl"
    />
  )
}

/**
 * Tells the layout store whether the sidebar (`asideRef`) has room for the docked player:
 * its height minus everything in it but the playlist list (`data-sidebar-list`) and the dock.
 */
export function useSidebarDockFit(asideRef: RefObject<HTMLElement | null>): void {
  const setDockFits = useEmbedLayoutStore((s) => s.setDockFits)

  useEffect(() => {
    const aside = asideRef.current
    if (!aside) return
    const measure = (): void => {
      let fixed = 0
      for (const child of Array.from(aside.children) as HTMLElement[]) {
        if (child.hasAttribute('data-sidebar-list') || child.hasAttribute('data-embed-dock')) continue
        const style = getComputedStyle(child)
        fixed += child.offsetHeight + parseFloat(style.marginTop) + parseFloat(style.marginBottom)
      }
      setDockFits(aside.clientHeight - fixed >= DOCK_OUTER_HEIGHT + MIN_LIST_HEIGHT)
    }
    measure()
    const resize = new ResizeObserver(measure)
    const watch = (): void => {
      resize.disconnect()
      resize.observe(aside)
      for (const child of Array.from(aside.children)) resize.observe(child)
    }
    watch()
    // Children come and go (the new-playlist form, the update banner): watch the new ones too.
    const mutations = new MutationObserver(() => {
      watch()
      measure()
    })
    mutations.observe(aside, { childList: true })
    return () => {
      resize.disconnect()
      mutations.disconnect()
    }
  }, [asideRef, setDockFits])
}
