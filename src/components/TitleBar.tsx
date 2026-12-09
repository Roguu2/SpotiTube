import { useEffect, useState, type ReactNode } from 'react'
import { Copy, Minus, Square, X } from 'lucide-react'
import type { DesktopPlatform } from '@core/ipc'
import { t } from '@/i18n'

interface TitleBarProps {
  platform: DesktopPlatform
}

export function TitleBar({ platform }: TitleBarProps) {
  const [maximized, setMaximized] = useState(false)
  const isMac = platform === 'darwin'

  useEffect(() => {
    void window.electronAPI.window.isMaximized().then(setMaximized)
    return window.electronAPI.window.onMaximizedChange(setMaximized)
  }, [])

  return (
    <header
      className="app-drag flex h-11 shrink-0 items-center justify-between border-b border-white/5 bg-base/80"
      onDoubleClick={() => window.electronAPI.window.toggleMaximize()}
    >
      {/* macOS traffic lights sit in the first ~80px (hiddenInset). */}
      <div className={`flex items-center gap-3 ${isMac ? 'pl-20' : 'pl-4'}`}>
        <Logo />
        {/* Quiet, widely spaced wordmark: the line-drawn logo carries the colour. */}
        <span className="text-[11px] font-semibold tracking-[0.32em] text-zinc-300 uppercase">SpotiTube</span>
      </div>

      {!isMac && (
        <div className="app-no-drag flex h-full" onDoubleClick={(e) => e.stopPropagation()}>
          <WindowButton label={t('Minimize')} onClick={() => window.electronAPI.window.minimize()}>
            <Minus size={15} strokeWidth={1.75} />
          </WindowButton>
          <WindowButton
            label={maximized ? t('Restore') : t('Maximize')}
            onClick={() => window.electronAPI.window.toggleMaximize()}
          >
            {maximized ? (
              <Copy size={12} strokeWidth={1.75} className="-scale-x-100" />
            ) : (
              <Square size={12} strokeWidth={1.75} />
            )}
          </WindowButton>
          <WindowButton label={t('Close')} danger onClick={() => window.electronAPI.window.close()}>
            <X size={16} strokeWidth={1.75} />
          </WindowButton>
        </div>
      )}
    </header>
  )
}

interface WindowButtonProps {
  label: string
  danger?: boolean
  onClick: () => void
  children: ReactNode
}

function WindowButton({ label, danger = false, onClick, children }: WindowButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`flex h-full w-12 items-center justify-center text-zinc-400 transition-colors ${
        danger ? 'hover:bg-[#e81123] hover:text-white' : 'hover:bg-white/10 hover:text-zinc-100'
      }`}
    >
      {children}
    </button>
  )
}

function Logo() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id="st-logo" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1DB954" />
          <stop offset="100%" stopColor="#FF0000" />
        </linearGradient>
      </defs>
      {/* Line drawing of a record with a play glyph, matching the app icon. */}
      <g fill="none" stroke="url(#st-logo)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <path d="M5.1 10.1A7.4 7.4 0 0 1 10.1 5.1" />
        <path d="M18.9 13.9A7.4 7.4 0 0 1 13.9 18.9" />
        <path d="M10.2 8.9v6.2l5-3.1z" />
      </g>
    </svg>
  )
}
