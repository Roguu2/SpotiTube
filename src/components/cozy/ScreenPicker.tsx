import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Monitor, MonitorOff, Tv } from 'lucide-react'
import type { CozyDisplay } from '@core/ipc'
import { useCozyScreenStore } from '@/hooks/useCozyScreenBridge'
import { cx } from '@/lib/format'
import { t } from '@/i18n'

/** The header button that opens this picker; clicks on it toggle the picker instead of closing it twice. */
export const screenButtonLabel = (): string => t('Show on another screen')

/**
 * Picks the screen cozy mode should also show on: a TV on HDMI, or one cast to
 * with Win+K. Music keeps playing from this window; the other screen only shows it.
 */
export function ScreenPicker({ onClose }: { onClose: () => void }) {
  const open = useCozyScreenStore((s) => s.open)
  const [displays, setDisplays] = useState<CozyDisplay[] | null>(null)
  const [failed, setFailed] = useState(false)
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false
    void window.electronAPI.cozyScreen.getDisplays().then(
      (list) => !cancelled && setDisplays(list),
      () => !cancelled && setDisplays([])
    )
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const onDown = (event: MouseEvent): void => {
      const target = event.target as HTMLElement
      if (!panel.current?.contains(target) && !target.closest(`[aria-label="${screenButtonLabel()}"]`)) onClose()
    }
    window.addEventListener('mousedown', onDown)
    return () => window.removeEventListener('mousedown', onDown)
  }, [onClose])

  const show = async (display: CozyDisplay): Promise<void> => {
    const ok = await window.electronAPI.cozyScreen.open(display.id).catch(() => false)
    setFailed(!ok)
    if (ok) onClose()
  }

  const others = displays?.filter((d) => !d.current) ?? []

  return (
    <motion.div
      ref={panel}
      data-cozy-picker
      role="dialog"
      aria-label={t('Show cozy mode on another screen')}
      initial={{ opacity: 0, y: -6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -6, scale: 0.98 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className="absolute top-12 right-0 z-50 w-[320px] origin-top-right rounded-2xl border border-white/10 bg-black/55 p-4 text-left shadow-2xl shadow-black/60 backdrop-blur-xl"
    >
      <h2 className="mb-1 text-[11px] font-semibold tracking-[0.2em] text-white/50 uppercase">{t('Show on a TV')}</h2>
      <p className="mb-3 text-[12px] leading-snug text-white/55">{t('The music keeps playing here; the other screen shows cozy mode, fullscreen.')}</p>

      <div className="space-y-1">
        {displays === null && <p className="px-3 py-2 text-[12px] text-white/45">{t('Looking for screens…')}</p>}
        {displays?.map((display) => (
          <button
            key={display.id}
            type="button"
            onClick={() => void show(display)}
            className={cx(
              'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-white/80 transition duration-150 hover:bg-white/10 hover:text-white',
              display.current && 'text-white/55'
            )}
          >
            {display.current ? <Monitor size={18} className="shrink-0" /> : <Tv size={18} className="shrink-0 text-[rgb(var(--cozy-accent))]" />}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium">{display.label}</span>
              <span className="block text-[11px] text-white/45">
                {display.width} × {display.height}
                {display.current ? ` · ${t('this screen')}` : display.primary ? ` · ${t('main screen')}` : ''}
              </span>
            </span>
          </button>
        ))}
      </div>

      {displays !== null && others.length === 0 && (
        <p className="mt-2 rounded-xl bg-white/[0.05] px-3 py-2.5 text-[11.5px] leading-snug text-white/60">
          {t('No other screen yet. Plug in a TV with HDMI, or press')} <b className="text-white/80">Win+K</b>{' '}
          {t('to cast to one, then')} <b className="text-white/80">Win+P → {t('Extend')}</b>{' '}
          {t('so it becomes a screen of its own.')}
        </p>
      )}
      {failed && <p className="mt-2 px-3 text-[11.5px] text-rose-300/90">{t('That screen is gone. Try again.')}</p>}

      {open && (
        <button
          type="button"
          onClick={() => void window.electronAPI.cozyScreen.close().then(onClose)}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-[12.5px] font-medium text-white/85 transition hover:bg-white/15 hover:text-white"
        >
          <MonitorOff size={15} /> {t('Stop showing on the other screen')}
        </button>
      )}
    </motion.div>
  )
}
