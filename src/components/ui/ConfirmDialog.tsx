import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from './IconButton'
import { Modal } from './Modal'
import { t } from '@/i18n'

interface ConfirmDialogProps {
  open: boolean
  title: string
  children: ReactNode
  confirmLabel: string
  onConfirm: () => void | Promise<void>
  onClose: () => void
}

/** A small "are you sure?" for actions that can't be undone. */
export function ConfirmDialog({ open, title, children, confirmLabel, onConfirm, onClose }: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    // Focus the safe choice, so Enter right after opening doesn't delete anything.
    const id = window.setTimeout(() => cancelRef.current?.focus(), 0)
    // Captured first, so Escape closes only this dialog and not a modal underneath it.
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.clearTimeout(id)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [open, onClose])

  return (
    <Modal open={open} onClose={onClose} title={title} className="max-w-sm">
      <div className="px-6 py-4 text-[13.5px] leading-relaxed text-zinc-400">{children}</div>
      <footer className="flex justify-end gap-2 px-6 pb-5">
        <Button ref={cancelRef} variant="ghost" onClick={onClose}>
          {t('Cancel')}
        </Button>
        <Button
          variant="danger"
          disabled={busy}
          onClick={() => {
            setBusy(true)
            void Promise.resolve(onConfirm()).finally(() => {
              setBusy(false)
              onClose()
            })
          }}
        >
          {confirmLabel}
        </Button>
      </footer>
    </Modal>
  )
}
