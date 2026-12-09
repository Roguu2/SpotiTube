import { AnimatePresence, motion } from 'framer-motion'
import { CircleCheck, Info, TriangleAlert, X } from 'lucide-react'
import { useToastStore, type ToastKind } from '@/store/useToastStore'
import { t } from '@/i18n'

const ICONS: Record<ToastKind, typeof Info> = { info: Info, success: CircleCheck, error: TriangleAlert }
const TONES: Record<ToastKind, string> = {
  info: 'text-sky-300',
  success: 'text-spotify',
  error: 'text-red-400'
}

export function Toasts() {
  const toasts = useToastStore((s) => s.toasts)
  const dismiss = useToastStore((s) => s.dismiss)
  const hold = useToastStore((s) => s.hold)
  const release = useToastStore((s) => s.release)

  return (
    <div className="pointer-events-none fixed right-4 bottom-28 z-50 flex w-96 max-w-[calc(100vw-2rem)] flex-col items-end gap-2">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const Icon = ICONS[toast.kind]
          return (
            <motion.div
              key={toast.id}
              layout
              role={toast.kind === 'error' ? 'alert' : 'status'}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24, transition: { duration: 0.15 } }}
              onPointerEnter={() => hold(toast.id)}
              onPointerLeave={() => release(toast.id)}
              className="pointer-events-auto flex w-full items-start gap-3 rounded-xl border border-white/10 bg-surface-raised/95 px-3.5 py-3 text-[13px] text-zinc-200 shadow-xl shadow-black/50 backdrop-blur-xl"
            >
              <Icon size={16} className={`mt-0.5 shrink-0 ${TONES[toast.kind]}`} />
              <p className="min-w-0 flex-1 leading-snug break-words">{toast.message}</p>
              {toast.action && (
                <button
                  type="button"
                  onClick={() => {
                    toast.action?.run()
                    dismiss(toast.id)
                  }}
                  className="-my-0.5 shrink-0 rounded-md px-2 py-0.5 text-[12.5px] font-semibold text-spotify transition-colors hover:bg-white/8 hover:text-spotify-bright"
                >
                  {toast.action.label}
                </button>
              )}
              <button
                type="button"
                aria-label={t('Dismiss')}
                title={t('Dismiss')}
                onClick={() => dismiss(toast.id)}
                className="shrink-0 text-zinc-500 transition-colors hover:text-zinc-200"
              >
                <X size={14} />
              </button>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
