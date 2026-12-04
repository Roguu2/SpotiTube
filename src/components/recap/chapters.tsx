import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check } from 'lucide-react'
import type { Recap } from '@core/ipc'
import { artistLine, type UnifiedTrack } from '@core/types'
import { Artwork } from '@/components/ui/Artwork'
import { Burst, EASE, Rise, number } from './parts'
import { cx } from '@/lib/format'

/** One side of an LP: about this many minutes of music. */
const LP_MINUTES = 45
/** An LP in its sleeve, standing in a stack. */
const LP_CM = 0.35
/** LPs a record crate holds. */
const CRATE = 50

/** Things about as tall as a stack of records, shortest first. */
const HEIGHTS: [number, string][] = [
  [30, 'a cat sitting up'],
  [75, 'a kitchen table'],
  [175, 'most people'],
  [210, 'a doorway'],
  [550, 'a giraffe'],
  [1_000, 'a three-storey house'],
  [Infinity, 'a lighthouse']
]

/** Your minutes as a box set of LPs, stacked. */
export function BoxSet({ minutes }: { minutes: number }) {
  const lps = Math.max(1, Math.round(minutes / LP_MINUTES))
  const cm = lps * LP_CM
  const taller = [...HEIGHTS].reverse().find(([height]) => cm >= height * 0.95)?.[1]
  const shown = Math.min(lps, 48)
  const height = cm >= 100 ? `${(cm / 100).toLocaleString(undefined, { maximumFractionDigits: 1 })} m` : `${Math.round(cm)} cm`
  return (
    <div className="flex w-full items-end gap-[6vw]">
      <div className="flex h-[min(40vh,340px)] w-[140px] shrink-0 flex-col-reverse items-center" aria-hidden="true">
        {Array.from({ length: shown }, (_, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: -120 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.3 + i * 0.06, ease: EASE }}
            className="w-full shrink-0 rounded-[2px] border-t border-white/20"
            style={{
              height: `${100 / Math.max(shown, 12)}%`,
              background: `hsl(${(i * 37) % 360} 55% ${32 + (i % 3) * 8}%)`,
              transform: `translateX(${((i * 13) % 9) - 4}px)`
            }}
          />
        ))}
      </div>
      <div className="pb-2">
        <Rise delay={0.2}>
          <p className="font-cozy text-[clamp(64px,8vw,132px)] leading-none font-bold tracking-tight italic">
            {number(lps)} <span className="text-[0.45em] not-italic">LP{lps === 1 ? '' : 's'}</span>
          </p>
        </Rise>
        <Rise delay={0.9}>
          <p className="mt-5 text-[19px] font-semibold text-white/75">
            {taller ? `${height} tall. Taller than ${taller}.` : lps >= CRATE ? `${number(Math.floor(lps / CRATE))} full crates.` : 'A shelf’s worth.'}
          </p>
        </Rise>
      </div>
    </div>
  )
}

/** One answer in a pick-one game: a song cover, or an artist (round picture). */
export interface PickOption {
  id: string
  title: string
  sub?: string
  artworkUrl?: string
}

/**
 * A quick game: three choices, one of them right. Picking one reveals the answer
 * (with confetti when you got it). `onPick` lets the chapter play something.
 */
export function PickOne({
  question,
  options,
  answerId,
  picked,
  round = false,
  onPick
}: {
  question: string
  options: PickOption[]
  answerId: string
  picked: string | null
  round?: boolean
  onPick: (id: string) => void
}) {
  const answer = options.find((o) => o.id === answerId)
  const right = picked === answerId
  return (
    <div className="relative w-full">
      <Rise>
        <h2 className="font-cozy text-[clamp(38px,4.4vw,70px)] leading-none font-semibold tracking-tight italic">{question}</h2>
      </Rise>
      <div className="mt-10 flex gap-7">
        {options.map((option, i) => {
          const isAnswer = picked !== null && option.id === answerId
          const wrong = picked === option.id && option.id !== answerId
          return (
            <Rise key={option.id} delay={0.25 + i * 0.12}>
              <motion.button
                type="button"
                disabled={picked !== null}
                onClick={(event) => {
                  event.stopPropagation()
                  onPick(option.id)
                }}
                whileHover={picked === null ? { y: -8, rotate: i === 1 ? 0 : i === 0 ? -3 : 3 } : undefined}
                whileTap={picked === null ? { scale: 0.94 } : undefined}
                animate={isAnswer ? { scale: 1.08, y: -6 } : wrong ? { x: [0, -10, 10, -6, 6, 0], opacity: 0.4 } : picked !== null ? { opacity: 0.35 } : {}}
                transition={{ duration: 0.5 }}
                className="group w-[clamp(130px,13vw,200px)] text-left"
              >
                <div
                  className={cx(
                    'relative overflow-hidden shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)] ring-4 transition',
                    round ? 'rounded-full' : 'rounded-xl',
                    isAnswer ? 'ring-amber-300' : wrong ? 'ring-rose-400' : 'ring-transparent group-hover:ring-white/40'
                  )}
                >
                  <Artwork src={option.artworkUrl} alt="" className="aspect-square w-full rounded-none! object-cover" />
                  {isAnswer && (
                    <motion.span
                      initial={{ scale: 0, rotate: -90 }}
                      animate={{ scale: 1, rotate: 0 }}
                      className="absolute inset-0 m-auto grid size-12 place-items-center rounded-full bg-amber-300 text-black shadow-lg"
                    >
                      <Check size={26} strokeWidth={3} />
                    </motion.span>
                  )}
                </div>
                <p className={cx('mt-3 line-clamp-2 text-[16px] font-bold', round && 'text-center')}>{option.title}</p>
                {option.sub && <p className="truncate text-[13px] text-white/55">{option.sub}</p>}
              </motion.button>
            </Rise>
          )
        })}
      </div>
      <div className="mt-8 h-8">
        {picked !== null && answer ? (
          <motion.p initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="font-cozy text-[26px] font-semibold italic">
            {right ? 'Nailed it.' : `Nope, it's ${answer.title}.`}
          </motion.p>
        ) : (
          <p className="text-[14px] text-white/45">Pick one.</p>
        )}
      </div>
      {right && <Burst />}
    </div>
  )
}

/** The pick-one game for your most played song: the cover you pick plays. */
export function songOptions(tracks: UnifiedTrack[]): PickOption[] {
  return tracks.map((t) => ({ id: t.id, title: t.title, sub: artistLine(t), artworkUrl: t.artworkUrl }))
}

/** Flipping through a crate: your top artists from fifth up to second, one sleeve at a time. */
export function CrateDigging({ artists }: { artists: Recap['topArtists'] }) {
  // Fifth first, building up to second; the headliner gets the next chapter.
  const crate = artists.slice(1, 6).map((artist, i) => ({ artist, rank: i + 2 })).reverse()
  const [front, setFront] = useState(0)

  useEffect(() => {
    if (front >= crate.length - 1) return
    const timer = window.setTimeout(() => setFront((f) => f + 1), 1_500)
    return () => window.clearTimeout(timer)
  }, [front, crate.length])

  return (
    <div className="flex w-full items-center gap-[5vw]">
      <div className="relative h-[min(46vh,360px)] w-[min(46vh,360px)] shrink-0" style={{ perspective: 1200 }}>
        <AnimatePresence>
        {crate.map(({ artist, rank }, i) => {
          const behind = i - front
          if (behind < 0) return null
          return (
            <motion.div
              key={artist.name}
              className="absolute inset-0 overflow-hidden rounded-md shadow-[0_30px_60px_-25px_rgba(0,0,0,0.95)]"
              initial={false}
              animate={{
                y: behind * -14,
                scale: 1 - behind * 0.05,
                opacity: behind > 3 ? 0 : 1 - behind * 0.18,
                rotateX: 0,
                zIndex: 10 - behind
              }}
              exit={{ rotateX: 80, y: 120, opacity: 0 }}
              transition={{ duration: 0.6, ease: EASE }}
              style={{ transformOrigin: 'bottom center' }}
            >
              <Artwork src={artist.artworkUrl} alt="" className="absolute inset-0 size-full rounded-none! object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-5">
                <span className="font-mono text-[12px] font-bold text-white/70">#{rank}</span>
                <p className="truncate text-[24px] font-extrabold tracking-tight">{artist.name}</p>
              </div>
            </motion.div>
          )
        })}
        </AnimatePresence>
        {/* The crate's front edge. */}
        <div className="absolute -inset-x-4 -bottom-5 h-16 rounded-b-md border-t-4 border-amber-900/70 bg-gradient-to-b from-amber-800/90 to-amber-950" />
      </div>
      <div className="min-w-0">
        <Rise>
          <h2 className="font-cozy text-[clamp(38px,4.2vw,66px)] leading-none font-semibold tracking-tight italic">
            Your crate
          </h2>
        </Rise>
        <ol className="mt-7 space-y-1.5">
          {[...crate].reverse().map(({ artist, rank }) => {
            const shown = crate.findIndex((c) => c.rank === rank) <= front
            return (
              <li
                key={artist.name}
                className={cx('flex items-baseline gap-3 text-[16px] transition-opacity duration-500', shown ? 'opacity-100' : 'opacity-0')}
              >
                <span className="w-7 font-mono text-[12px] text-white/45">#{rank}</span>
                <span className="font-semibold">{artist.name}</span>
                <span className="text-[13px] text-white/50">{number(artist.minutes)} min</span>
              </li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}

const MONTH = (year: number, month: number): string => new Date(year, month, 1).toLocaleDateString(undefined, { month: 'short' })

/** Your year as twelve 7-inch singles, one per month, bigger for the months you listened more. */
export function YearInSingles({ months, year }: { months: number[]; year: number }) {
  const max = Math.max(1, ...months)
  const top = months.indexOf(max)
  return (
    <div className="w-full">
      <Rise>
        <h2 className="font-cozy text-[clamp(38px,4.2vw,66px)] leading-none font-semibold tracking-tight italic">
          {months[top] > 0 ? (
            <>
              {new Date(year, top, 1).toLocaleDateString(undefined, { month: 'long' })} was your loudest month
            </>
          ) : (
            'Your year, month by month'
          )}
        </h2>
      </Rise>
      <div className="mt-10 flex flex-wrap items-end gap-x-4 gap-y-6">
        {months.map((minutes, month) => {
          const level = minutes / max
          const size = 44 + level * 76
          const isTop = month === top && minutes > 0
          return (
            <motion.div
              key={month}
              initial={{ opacity: 0, y: 30, rotate: -90 }}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              transition={{ duration: 0.8, delay: 0.3 + month * 0.07, ease: EASE }}
              className="flex flex-col items-center gap-2"
            >
              <div
                className={cx('relative rounded-full shadow-[0_12px_30px_-12px_rgba(0,0,0,0.9)]', minutes <= 0 && 'opacity-30')}
                style={{
                  width: size,
                  height: size,
                  background: 'repeating-radial-gradient(circle, #141318 0 2px, #1d1c22 2px 3px)',
                  animation: minutes > 0 ? `st-spin ${isTop ? 2.2 : 5}s linear infinite` : undefined
                }}
              >
                <div
                  className={cx('absolute inset-[34%] rounded-full', isTop ? 'bg-amber-300' : 'bg-white/70')}
                  style={{ opacity: 0.35 + level * 0.65 }}
                />
                <div className="absolute inset-[47%] rounded-full bg-[#0b0a0c]" />
              </div>
              <span className={cx('text-[11px] font-bold tracking-widest uppercase', isTop ? 'text-amber-300' : 'text-white/50')}>
                {MONTH(year, month)}
              </span>
              <span className="-mt-1.5 font-mono text-[10px] text-white/40 tabular-nums">{number(Math.round(minutes / 60))}h</span>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}
