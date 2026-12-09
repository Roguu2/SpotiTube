import { create } from 'zustand'
import { t } from '@/i18n'

export type ToastKind = 'info' | 'success' | 'error'

export interface ToastAction {
  label: string
  run: () => void
}

export interface Toast {
  id: number
  kind: ToastKind
  message: string
  /** A button in the toast, e.g. "Undo"; pressing it runs the action and closes the toast. */
  action?: ToastAction
}

interface ToastState {
  toasts: Toast[]
  push(kind: ToastKind, message: string, action?: ToastAction): void
  dismiss(id: number): void
  /** Stops a toast's countdown while the pointer is over it, so it can be read (or undone). */
  hold(id: number): void
  /** Restarts the countdown when the pointer leaves. */
  release(id: number): void
}

const TTL_MS: Record<ToastKind, number> = { info: 3500, success: 3000, error: 6500 }
/** Toasts with an action stay a little longer, to leave time to press it. */
const ACTION_TTL_MS = 6000
const MAX_VISIBLE = 4
let nextId = 1
const timers = new Map<number, number>()

function ttl(toast: Toast): number {
  return toast.action ? ACTION_TTL_MS : TTL_MS[toast.kind]
}

export const useToastStore = create<ToastState>((set, get) => {
  const schedule = (toast: Toast): void => {
    window.clearTimeout(timers.get(toast.id))
    timers.set(
      toast.id,
      window.setTimeout(() => get().dismiss(toast.id), ttl(toast))
    )
  }

  return {
    toasts: [],
    push(kind, message, action) {
      // Collapse repeats of the same message (e.g. a burst of failed tracks); an action toast
      // replaces its twin so its button undoes the latest change.
      const twin = get().toasts.find((t) => t.message === message)
      if (twin && !action) return
      if (twin) get().dismiss(twin.id)
      const toast: Toast = { id: nextId++, kind, message, action }
      set({ toasts: [...get().toasts, toast].slice(-MAX_VISIBLE) })
      schedule(toast)
    },
    dismiss(id) {
      window.clearTimeout(timers.get(id))
      timers.delete(id)
      set({ toasts: get().toasts.filter((t) => t.id !== id) })
    },
    hold(id) {
      window.clearTimeout(timers.get(id))
    },
    release(id) {
      const toast = get().toasts.find((t) => t.id === id)
      if (toast) schedule(toast)
    }
  }
})

export const toast = {
  info: (message: string) => useToastStore.getState().push('info', message),
  success: (message: string) => useToastStore.getState().push('success', message),
  error: (message: string) => useToastStore.getState().push('error', message),
  /** An info toast with an "Undo" button. */
  undoable: (message: string, undo: () => void) => useToastStore.getState().push('info', message, { label: t('Undo'), run: undo })
}
