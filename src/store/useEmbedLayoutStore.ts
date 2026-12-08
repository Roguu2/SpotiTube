import { create } from 'zustand'

export type EmbedCorner = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left'
export type EmbedSize = 'compact' | 'normal' | 'large'

interface EmbedLayout {
  /**
   * Floating over the content in a corner. Otherwise (the default) the player finds its own
   * spot where it covers nothing: the bottom of the queue while that is open, else the sidebar.
   */
  floating: boolean
  corner: EmbedCorner
  size: EmbedSize
}

interface EmbedLayoutState extends EmbedLayout {
  /** The sidebar element the docked player is laid over (it is never re-parented: that would reload it). */
  dockSlot: HTMLElement | null
  /** Whether the sidebar has room for the player below its links (short laptop windows do not). */
  dockFits: boolean
  /** The spot at the bottom of the queue panel, used instead of the sidebar while the queue is open. */
  queueSlot: HTMLElement | null
  /**
   * A full-size spot (Now playing, the mini player, cozy mode) that takes precedence over everything
   * else. Views claim and release it only through their slot element's ref callback: React
   * releases the old one before the next view claims it, so views can hand over in one commit.
   */
  stageSlot: HTMLElement | null
  setLayout(patch: Partial<EmbedLayout>): void
  cycleSize(): void
  setDockSlot(el: HTMLElement | null): void
  setDockFits(fits: boolean): void
  setQueueSlot(el: HTMLElement | null): void
  setStageSlot(el: HTMLElement | null): void
}

// v2: the player now docks by itself, so earlier "floating" choices start over from the default.
const KEY = 'spotitube.embedLayout.v2'
const CORNERS: EmbedCorner[] = ['bottom-right', 'bottom-left', 'top-right', 'top-left']
const SIZES: EmbedSize[] = ['compact', 'normal', 'large']
const DEFAULT_LAYOUT: EmbedLayout = { floating: false, corner: 'bottom-right', size: 'normal' }

function read(): EmbedLayout {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<EmbedLayout> | null
    if (!raw) return DEFAULT_LAYOUT
    return {
      floating: raw.floating === true,
      corner: CORNERS.includes(raw.corner as EmbedCorner) ? (raw.corner as EmbedCorner) : DEFAULT_LAYOUT.corner,
      size: SIZES.includes(raw.size as EmbedSize) ? (raw.size as EmbedSize) : DEFAULT_LAYOUT.size
    }
  } catch {
    return DEFAULT_LAYOUT
  }
}

function write(layout: EmbedLayout): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(layout))
  } catch {
    // Layout is a per-device convenience; losing it is harmless.
  }
}

export const useEmbedLayoutStore = create<EmbedLayoutState>((set, get) => ({
  ...read(),
  dockSlot: null,
  dockFits: true,
  queueSlot: null,
  stageSlot: null,

  setLayout(patch) {
    set(patch)
    const { floating, corner, size } = get()
    write({ floating, corner, size })
  },

  cycleSize() {
    const next = SIZES[(SIZES.indexOf(get().size) + 1) % SIZES.length]
    get().setLayout({ size: next })
  },

  setDockSlot(dockSlot) {
    set({ dockSlot })
  },

  setDockFits(dockFits) {
    if (dockFits !== get().dockFits) set({ dockFits })
  },

  setQueueSlot(queueSlot) {
    set({ queueSlot })
  },

  setStageSlot(stageSlot) {
    set({ stageSlot })
  }
}))
