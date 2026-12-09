import { useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { cx } from '@/lib/format'
import { locale, t, tn } from '@/i18n'

export const EASE = [0.16, 1, 0.3, 1] as const

export const number = (n: number): string => n.toLocaleString(locale)

/** "14 hours", "2.7 hours" or "45 minutes": whichever reads best. */
export function duration(minutes: number): { value: number; unit: string } {
  if (minutes < 120) {
    const value = Math.round(minutes)
    return { value, unit: tn(value, 'minute', 'minutes') }
  }
  const hours = minutes / 60
  const value = hours < 10 ? Math.round(hours * 10) / 10 : Math.round(hours)
  // A fraction ("2.7 hours") takes the same form as 2 in both languages.
  return { value, unit: tn(Number.isInteger(value) ? value : 2, 'hour', 'hours') }
}

export function durationText(minutes: number): string {
  const { value, unit } = duration(minutes)
  return `${value.toLocaleString(locale)} ${unit}`
}

/** Something everyone knows the length of, so a total feels real. */
export function comparison(minutes: number): string | null {
  const hours = minutes / 60
  if (hours >= 48) return t("That's {days} whole days of music, nonstop.", { days: (hours / 24).toLocaleString(locale, { maximumFractionDigits: 1 }) })
  if (hours >= 8) {
    const flights = Math.round(hours / 8)
    return tn(flights, 'Enough music for {n} flight across the Atlantic.', 'Enough music for {n} flights across the Atlantic.')
  }
  if (hours >= 2) {
    const films = Math.round(hours / 2)
    return tn(films, 'As long as {n} movie, back to back.', 'As long as {n} movies, back to back.')
  }
  return null
}

/** What kind of listener the busiest hour of the day makes you. */
export function personality(hour: number): { title: string; line: string } {
  if (hour >= 5 && hour < 11) return { title: t('Early bird'), line: t('Music before coffee. Respect.') }
  if (hour >= 11 && hour < 17) return { title: t('Daytime listener'), line: t('Soundtracking the nine-to-five.') }
  if (hour >= 17 && hour < 22) return { title: t('Evening listener'), line: t('Every sunset deserves a soundtrack.') }
  return { title: t('Night owl'), line: t('Sleep? Never heard of it.') }
}

/** Fades, lifts and un-blurs its children into place. */
export function Rise({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 22, filter: 'blur(6px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.8, delay, ease: EASE }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

const BURST_COLORS = ['#fcd34d', '#f472b6', '#a78bfa', '#34d399', '#38bdf8', '#fb7185', '#ffffff']

/** A burst of confetti and tiny records, for the big reveals. */
export function Burst({ pieces = 44, className }: { pieces?: number; className?: string }) {
  const [bits] = useState(() =>
    Array.from({ length: pieces }, (_, i) => {
      const angle = (i / pieces) * Math.PI * 2 + Math.random() * 0.5
      const reach = 160 + Math.random() * 260
      return {
        x: Math.cos(angle) * reach,
        y: Math.sin(angle) * reach * 0.8 - 80,
        fall: 140 + Math.random() * 220,
        spin: (Math.random() - 0.5) * 900,
        size: 9 + Math.random() * 10,
        record: i % 5 === 0,
        color: BURST_COLORS[i % BURST_COLORS.length],
        delay: Math.random() * 0.15
      }
    })
  )
  return (
    <div aria-hidden="true" className={cx('pointer-events-none absolute top-1/2 left-1/2 z-20', className)}>
      {bits.map((bit, i) => (
        <motion.span
          key={i}
          className="absolute block"
          style={
            bit.record
              ? {
                  width: bit.size * 1.6,
                  height: bit.size * 1.6,
                  borderRadius: '50%',
                  background: `radial-gradient(circle, ${bit.color} 0 22%, #0c0b0f 23% 100%)`
                }
              : { width: bit.size, height: bit.size * 0.45, borderRadius: 2, background: bit.color }
          }
          initial={{ x: 0, y: 0, rotate: 0, opacity: 1, scale: 0.4 }}
          animate={{ x: bit.x, y: [0, bit.y, bit.y + bit.fall], rotate: bit.spin, opacity: [1, 1, 0], scale: 1 }}
          transition={{
            duration: 2.6,
            delay: bit.delay,
            ease: 'easeOut',
            // Up and out fast, then a slow fall; visible until the very end.
            y: { duration: 2.6, delay: bit.delay, times: [0, 0.3, 1], ease: ['easeOut', 'easeIn'] },
            opacity: { duration: 2.6, delay: bit.delay, times: [0, 0.75, 1], ease: 'linear' }
          }}
        />
      ))}
    </div>
  )
}
