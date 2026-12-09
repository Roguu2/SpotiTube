import { Fragment, useState, type ReactNode } from 'react'
import { Check, ChevronDown, CircleHelp, Copy, ExternalLink, Lock, TriangleAlert } from 'lucide-react'
import { Switch } from '@/components/ui/Switch'
import { Button } from '@/components/ui/IconButton'
import { SourceBadge } from '@/components/ui/SourceBadge'
import { cx } from '@/lib/format'
import { t } from '@/i18n'

/* ── Building blocks ─────────────────────────────────────────────────── */

/** A titled group of rows. */
export function Card({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cx('mb-6', className)}>
      {title && <h4 className="mb-2 px-1 text-[11.5px] font-semibold tracking-[0.12em] text-zinc-500 uppercase">{title}</h4>}
      <div className="divide-y divide-white/6 rounded-xl bg-white/[0.03] ring-1 ring-white/[0.07]">{children}</div>
    </section>
  )
}

export function RowText({ label, description }: { label: ReactNode; description?: ReactNode }) {
  return (
    <span className="min-w-0">
      <span className="block text-[13.5px] font-medium text-zinc-100">{label}</span>
      {description && <span className="mt-0.5 block text-[12.5px] leading-relaxed text-zinc-400">{description}</span>}
    </span>
  )
}

/** A label and description with something on the right (a button, a value). */
export function Row({ label, description, children }: { label: ReactNode; description?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-6 px-4 py-3.5">
      <RowText label={label} description={description} />
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  )
}

export function SettingToggle({
  label,
  description,
  checked,
  onChange,
  disabled = false
}: {
  label: string
  description: string
  checked: boolean
  onChange: (v: boolean) => void
  disabled?: boolean
}) {
  return (
    <label
      className={cx(
        'group flex items-start justify-between gap-6 px-4 py-3.5 transition-colors duration-150 first:rounded-t-xl last:rounded-b-xl',
        disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-white/[0.035]'
      )}
    >
      <RowText label={label} description={description} />
      <Switch checked={checked} onChange={onChange} label={label} disabled={disabled} className="mt-0.5" />
    </label>
  )
}

/**
 * A translated sentence with markup inside: each `{key}` in `text` is replaced by `nodes[key]`,
 * so word order can differ between languages. Pass text that went through `t()`.
 */
export function withNodes(text: string, nodes: Record<string, ReactNode>): ReactNode {
  return text.split(/(\{\w+\})/g).map((piece, index) => {
    const key = /^\{(\w+)\}$/.exec(piece)?.[1]
    return <Fragment key={index}>{key !== undefined && key in nodes ? nodes[key] : piece}</Fragment>
  })
}

export const inputClass =
  'h-10 w-full rounded-lg bg-black/30 px-3 text-[13.5px] text-zinc-100 ring-1 ring-white/10 outline-none placeholder:text-zinc-600 focus:ring-white/30'

/** Names of things on another site's screen ("Create app"), so they stand out in the steps. */
export function Ui({ children }: { children: ReactNode }) {
  return <b className="font-semibold text-white">{children}</b>
}

export function Key({ children }: { children: ReactNode }) {
  return <kbd className="rounded-md bg-white/10 px-1.5 py-0.5 font-sans text-[12px] font-medium text-zinc-100 ring-1 ring-white/10">{children}</kbd>
}

export function ExternalButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-[12.5px] font-medium text-zinc-100 transition-colors duration-150 hover:bg-white/15"
    >
      {children} <ExternalLink size={12} />
    </a>
  )
}

/** A value to paste somewhere else, with a copy button. */
export function CopyField({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false)
  const copy = async (): Promise<void> => {
    await navigator.clipboard.writeText(value)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1500)
  }
  return (
    <div className="flex gap-2">
      <input readOnly value={value} aria-label={label} onFocus={(e) => e.target.select()} className={cx(inputClass, 'font-mono text-zinc-300')} />
      <Button variant="secondary" onClick={() => void copy()} aria-label={t('Copy {label}', { label })}>
        {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? t('Copied') : t('Copy')}
      </Button>
    </div>
  )
}

export function Steps({ children }: { children: ReactNode }) {
  return <ol className="space-y-5 px-4 py-4">{children}</ol>
}

export function Step({ n, title, children }: { n: number; title: ReactNode; children?: ReactNode }) {
  return (
    <li className="flex gap-3.5">
      <span className="mt-px flex size-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-[12px] font-semibold text-zinc-100 tabular-nums">
        {n}
      </span>
      <div className="min-w-0 flex-1 space-y-2.5">
        <p className="text-[13.5px] leading-relaxed text-zinc-300">{title}</p>
        {children}
      </div>
    </li>
  )
}

export function Note({ tone = 'info', children }: { tone?: 'info' | 'warn'; children: ReactNode }) {
  const Icon = tone === 'warn' ? TriangleAlert : Lock
  return (
    <div
      className={cx(
        'flex gap-2.5 rounded-lg px-3.5 py-2.5 text-[12.5px] leading-relaxed',
        tone === 'warn' ? 'bg-amber-400/10 text-amber-100/90 ring-1 ring-amber-300/20' : 'bg-white/[0.04] text-zinc-400 ring-1 ring-white/6'
      )}
    >
      <Icon size={14} className={cx('mt-0.5 shrink-0', tone === 'warn' ? 'text-amber-300' : 'text-zinc-500')} />
      <span>{children}</span>
    </div>
  )
}

/** A gentle warning under an input while what's typed doesn't look right yet. */
export function InputHint({ show, children }: { show: boolean; children: ReactNode }) {
  if (!show) return null
  return (
    <p className="flex items-start gap-1.5 text-[12px] leading-relaxed text-amber-200/90">
      <TriangleAlert size={13} className="mt-0.5 shrink-0" /> {children}
    </p>
  )
}

/** "Something not working?" — questions and answers, folded away until needed. */
export function Troubleshooting({ items }: { items: { q: ReactNode; a: ReactNode }[] }) {
  return (
    <details className="group border-t border-white/6 px-4 py-3">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-[13px] font-medium text-zinc-300 hover:text-white">
        <CircleHelp size={15} className="text-zinc-500" /> {t('Something not working?')}
        <ChevronDown size={14} className="ml-auto text-zinc-500 transition-transform duration-150 group-open:rotate-180" />
      </summary>
      <dl className="mt-3 space-y-3">
        {items.map((item, index) => (
          <div key={index}>
            <dt className="text-[13px] font-medium text-zinc-200">{item.q}</dt>
            <dd className="mt-0.5 text-[12.5px] leading-relaxed text-zinc-400">{item.a}</dd>
          </div>
        ))}
      </dl>
    </details>
  )
}

function StatusPill({ connected, name }: { connected: boolean; name?: string }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium',
        connected ? 'bg-spotify/15 text-spotify' : 'bg-white/6 text-zinc-400'
      )}
    >
      <span className={cx('size-1.5 rounded-full', connected ? 'bg-spotify' : 'bg-zinc-500')} />
      {connected ? (name ? t('Connected · {name}', { name }) : t('Connected')) : t('Not connected')}
    </span>
  )
}

export function AccountCard({
  source,
  name,
  connected,
  displayName,
  children
}: {
  source: 'spotify' | 'ytmusic'
  name: string
  connected: boolean
  displayName?: string
  children: ReactNode
}) {
  return (
    <section className="mb-6 overflow-hidden rounded-xl bg-white/[0.03] ring-1 ring-white/[0.07]">
      <header className="flex items-center justify-between gap-4 border-b border-white/6 px-4 py-3.5">
        <h4 className="flex items-center gap-2.5 text-[15px] font-semibold text-zinc-50">
          <SourceBadge source={source} /> {name}
        </h4>
        <StatusPill connected={connected} name={displayName} />
      </header>
      {children}
    </section>
  )
}
