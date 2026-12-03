import { type ReactNode } from 'react'
import { motion } from 'framer-motion'

export const EASE = [0.16, 1, 0.3, 1] as const

export const number = (n: number): string => n.toLocaleString()

/** What kind of listener the busiest hour makes you, and the record edition that goes with it. */
export function personality(hour: number): { title: string; edition: string; line: string } {
  if (hour >= 5 && hour < 11) return { title: 'Morning press', edition: 'Sunrise edition', line: 'Your records spin up with the sun.' }
  if (hour >= 11 && hour < 17) return { title: 'Daylight session', edition: 'Daylight edition', line: 'The music runs while the sun is up.' }
  if (hour >= 17 && hour < 22) return { title: 'Golden hour', edition: 'Golden hour edition', line: 'Your days wind down with a soundtrack.' }
  return { title: 'After hours', edition: 'After hours edition', line: 'Your best listening happens after dark.' }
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
