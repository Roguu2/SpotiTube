import { useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { Recap } from '@core/ipc'
import { artistLine, type UnifiedTrack } from '@core/types'
import { Artwork } from '@/components/ui/Artwork'
import { EASE, Rise, durationText } from './parts'
import { cx } from '@/lib/format'
import { locale, t } from '@/i18n'

export function hourLabel(hour: number): string {
  return new Date(2000, 0, 1, hour).toLocaleTimeString(locale, { hour: 'numeric' })
}

/** Big italic serif headline, liner-notes style. Plain text comes in word by word. */
export function Headline({ children, className }: { children: ReactNode; className?: string }) {
  const classes = cx('font-cozy text-[clamp(40px,4.6vw,74px)] leading-[0.98] font-semibold tracking-tight italic', className)
  if (typeof children !== 'string') return <h2 className={classes}>{children}</h2>
  const words = children.split(' ')
  return (
    <h2 className={classes} aria-label={children}>
      {words.map((word, i) => (
        <span key={i} aria-hidden="true" className="inline-block overflow-hidden pb-[0.08em] align-bottom">
          <motion.span
            className="inline-block"
            initial={{ y: '105%', rotate: 4 }}
            animate={{ y: '0%', rotate: 0 }}
            transition={{ duration: 0.7, delay: 0.15 + i * 0.08, ease: EASE }}
          >
            {word}
            {i < words.length - 1 ? ' ' : ''}
          </motion.span>
        </span>
      ))}
    </h2>
  )
}

/** A printed centre label: what a pressing plant would put on the record. */
export function PrintedLabel({ top, big, bottom, colors }: { top: string; big: string; bottom?: string; colors: [string, string] }) {
  return (
    <div
      className="flex size-full flex-col items-center justify-center px-[12%] text-center text-black"
      style={{ background: `radial-gradient(circle at 35% 30%, ${colors[0]}, ${colors[1]})` }}
    >
      <span className="text-[8px] font-black tracking-[0.25em] uppercase opacity-70">{top}</span>
      <span className="font-cozy mt-[4%] line-clamp-2 text-[clamp(16px,2vw,32px)] leading-none font-bold capitalize italic">{big}</span>
      {bottom && <span className="mt-[16%] text-[7px] font-bold tracking-[0.2em] uppercase opacity-60">{bottom}</span>}
    </div>
  )
}

export function CoverLabel({ src }: { src?: string }) {
  return <Artwork src={src} alt="" className="size-full rounded-none! object-cover" />
}

/** Top artists set like a festival poster: the headliner huge, everyone else in smaller rows. */
export function LineupPoster({ artists }: { artists: Recap['topArtists'] }) {
  const rows = [artists.slice(1, 4), artists.slice(4, 10)]
  return (
    <div>
      <Rise delay={0.2}>
        <p className="font-cozy text-[clamp(44px,5.4vw,92px)] leading-none font-black tracking-tight uppercase italic">{artists[0].name}</p>
      </Rise>
      {rows.map((row, r) =>
        row.length ? (
          <Rise key={r} delay={0.5 + r * 0.25}>
            <p
              className={cx(
                'mt-4 leading-snug font-extrabold tracking-wide uppercase',
                r === 0 ? 'text-[clamp(18px,1.9vw,28px)] text-white/90' : 'text-[clamp(13px,1.2vw,17px)] text-white/55'
              )}
            >
              {row.map((a) => a.name).join('  ·  ')}
            </p>
          </Rise>
        ) : null
      )}
    </div>
  )
}

/** Listening through the day: a bar per hour, the busiest in gold, times underneath. */
export function HourBars({ hours, peak }: { hours: number[]; peak: number }) {
  const max = Math.max(1, ...hours)
  const [hovered, setHovered] = useState<number | null>(null)
  return (
    <div aria-label={t('Listening by hour of the day')}>
      <div className="flex h-[min(20vh,150px)] items-end gap-[3px]">
        {hours.map((minutes, hour) => {
          const isPeak = hour === peak
          const isHovered = hovered === hour
          return (
            // The whole column answers to the pointer, so even a tiny bar is easy to point at.
            <div
              key={hour}
              className="relative flex h-full flex-1 items-end"
              onMouseEnter={() => setHovered(hour)}
              onMouseLeave={() => setHovered((h) => (h === hour ? null : h))}
            >
              <motion.div
                className="w-full origin-bottom rounded-t-full rounded-b-sm transition-[filter,background-color] duration-150"
                style={{
                  height: `${Math.max(3, (minutes / max) * 100)}%`,
                  background: isPeak ? 'linear-gradient(to top, #b45309, #fcd34d)' : isHovered ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.28)',
                  boxShadow: isPeak ? '0 0 24px rgba(252,211,77,0.55)' : undefined,
                  filter: isPeak && isHovered ? 'brightness(1.25)' : undefined
                }}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ type: 'spring', stiffness: 140, damping: 13, delay: 0.5 + hour * 0.03 }}
              />
              <AnimatePresence>
                {isHovered && (
                  <motion.span
                    initial={{ opacity: 0, y: 6, scale: 0.8 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.85, transition: { duration: 0.12 } }}
                    transition={{ type: 'spring', stiffness: 380, damping: 20 }}
                    className={cx(
                      'pointer-events-none absolute left-1/2 z-10 mb-2 -translate-x-1/2 rounded-xl px-3 py-1.5 text-center whitespace-nowrap shadow-lg',
                      isPeak ? 'bg-amber-300 text-black' : 'bg-white/95 text-black'
                    )}
                    style={{ bottom: `${Math.max(3, (minutes / max) * 100)}%` }}
                  >
                    <span className="block text-[12px] font-black">
                      {hourLabel(hour)} – {hourLabel((hour + 1) % 24)}
                    </span>
                    <span className="block text-[11px] font-semibold opacity-70">
                      {minutes > 0 ? t('{duration} of music', { duration: durationText(minutes) }) : t('no music')}
                    </span>
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
          )
        })}
      </div>
      <div className="mt-2 flex justify-between text-[12px] font-bold text-white/50">
        {[0, 6, 12, 18, 23].map((hour) => (
          <span key={hour}>{hourLabel(hour)}</span>
        ))}
      </div>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.4 }} className="mt-2 text-[13px] text-white/45">
        {t('Point at a bar to see that hour.')}
      </motion.p>
    </div>
  )
}

export function Kicker({ children }: { children: ReactNode }) {
  return <p className="text-[12px] font-bold tracking-[0.3em] text-white/50 uppercase">{children}</p>
}

/** A small rounded tag for a single fact, instead of a sentence. */
export function Chip({ children, tone = 'plain' }: { children: ReactNode; tone?: 'plain' | 'gold' }) {
  return (
    <motion.span
      initial={{ scale: 0.4, opacity: 0, rotate: -8 }}
      animate={{ scale: 1, opacity: 1, rotate: 0 }}
      whileHover={{ scale: 1.08, rotate: -2 }}
      transition={{ type: 'spring', stiffness: 380, damping: 14 }}
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[14px] font-bold',
        tone === 'gold' ? 'bg-amber-300 text-black shadow-[0_0_22px_rgba(252,211,77,0.35)]' : 'bg-white/12 text-white/90'
      )}
    >
      {children}
    </motion.span>
  )
}

/** A cheeky aside under the facts, arriving a beat later. */
export function Quip({ children, delay = 1.6 }: { children: ReactNode; delay?: number }) {
  return (
    <motion.p
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.6, delay, ease: EASE }}
      className="font-cozy mt-5 text-[19px] text-white/60 italic"
    >
      {children}
    </motion.p>
  )
}

export function Chips({ children, delay = 0.6 }: { children: ReactNode; delay?: number }) {
  return (
    <Rise delay={delay} className="mt-7 flex max-w-[600px] flex-wrap gap-2.5">
      {children}
    </Rise>
  )
}

/** One of your songs in a genre: cover, title and artist. */
export function GenreSong({ song, delay, plain = false }: { song: UnifiedTrack; delay: number; plain?: boolean }) {
  return (
    <motion.span
      initial={plain ? false : { opacity: 0, scale: 0.6, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 18, delay }}
      className={cx(
        'flex min-w-0 items-center gap-2 text-[12.5px]',
        plain ? 'mt-1.5' : 'max-w-[250px] rounded-full bg-white/10 py-1 pr-3.5 pl-1 backdrop-blur-sm'
      )}
      title={`${song.title} — ${artistLine(song)}`}
    >
      <Artwork src={song.artworkUrl} alt="" className="size-6 shrink-0 rounded-full!" />
      <span className="truncate">
        <b className="font-semibold">{song.title}</b> <span className="text-white/55">{artistLine(song)}</span>
      </span>
    </motion.span>
  )
}

const STICKER_TONES = ['#bef264', '#fde68a', '#f9a8d4', '#a5f3fc', '#ddd6fe']

/** A genre as a sticker slapped onto the sleeve: the bigger, the more you played it. */
export function GenreSticker({ genre, rank, delay }: { genre: string; rank: number; delay: number }) {
  const tilt = (rank % 2 ? 1 : -1) * (2 + rank)
  return (
    <motion.span
      initial={{ opacity: 0, scale: 2.2, rotate: tilt * 4 }}
      animate={{ opacity: 1, scale: 1, rotate: tilt }}
      transition={{ type: 'spring', stiffness: 260, damping: 14, delay }}
      className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 font-black text-black lowercase shadow-[0_10px_30px_-8px_rgba(0,0,0,0.7)]"
      style={{ background: STICKER_TONES[rank % STICKER_TONES.length], fontSize: Math.max(15, 30 - rank * 4) }}
    >
      <span className="font-mono text-[0.5em] opacity-60">#{rank + 1}</span>
      {genre}
    </motion.span>
  )
}
