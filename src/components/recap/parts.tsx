import { useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { cx } from '@/lib/format'

export const EASE = [0.16, 1, 0.3, 1] as const

export const number = (n: number): string => n.toLocaleString()

/** "14 hours", "2.7 hours" or "45 minutes": whichever reads best. */
export function duration(minutes: number): { value: number; unit: string } {
  if (minutes < 120) return { value: Math.round(minutes), unit: Math.round(minutes) === 1 ? 'minute' : 'minutes' }
  const hours = minutes / 60
  return { value: hours < 10 ? Math.round(hours * 10) / 10 : Math.round(hours), unit: 'hours' }
}

export function durationText(minutes: number): string {
  const { value, unit } = duration(minutes)
  return `${value.toLocaleString()} ${unit}`
}

/** Something everyone knows the length of, so a total feels real. */
export function comparison(minutes: number): string | null {
  const hours = minutes / 60
  if (hours >= 48) return `That's ${(hours / 24).toLocaleString(undefined, { maximumFractionDigits: 1 })} whole days of music, nonstop.`
  if (hours >= 8) {
    const flights = Math.round(hours / 8)
    return `Enough music for ${flights} flight${flights === 1 ? '' : 's'} across the Atlantic.`
  }
  if (hours >= 2) {
    const films = Math.round(hours / 2)
    return `As long as ${films} movie${films === 1 ? '' : 's'}, back to back.`
  }
  return null
}

/** What kind of listener the busiest hour of the day makes you. */
export function personality(hour: number): { title: string; line: string } {
  if (hour >= 5 && hour < 11) return { title: 'Early bird', line: 'Music before coffee. Respect.' }
  if (hour >= 11 && hour < 17) return { title: 'Daytime listener', line: 'Soundtracking the nine-to-five.' }
  if (hour >= 17 && hour < 22) return { title: 'Evening listener', line: 'Every sunset deserves a soundtrack.' }
  return { title: 'Night owl', line: 'Sleep? Never heard of it.' }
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
