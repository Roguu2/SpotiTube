import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Play } from 'lucide-react'
import type { Recap } from '@core/ipc'
import { artistLine, type UnifiedTrack } from '@core/types'
import { Artwork } from '@/components/ui/Artwork'
import { EqualizerBars } from '@/components/ui/EqualizerBars'
import { Burst, EASE, Rise, durationText, number } from './parts'
import { cx } from '@/lib/format'
import { locale, t, tn } from '@/i18n'

/** One of a few lines, the same one every time for the same answer. */
function quip(seed: string, lines: string[]): string {
  const hash = [...seed].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9_973, 7)
  return lines[hash % lines.length]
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
            {right
              ? quip(answerId, [t('Nailed it.'), t('You know yourself.'), t('Too easy, right?')])
              : quip(answerId, [
                  t("Nope! It's {title}.", { title: answer.title }),
                  t("Plot twist: it's {title}.", { title: answer.title }),
                  t("So close. It's {title}.", { title: answer.title })
                ])}
          </motion.p>
        ) : (
          <p className="text-[14px] text-white/45">{t('Go with your gut.')}</p>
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
            {t('Your crew')}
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

const MONTH = (year: number, month: number): string => new Date(year, month, 1).toLocaleDateString(locale, { month: 'short' })

/** A colour per month, through the seasons: winter violet, spring green, summer gold, autumn rose. */
function monthHue(month: number): number {
  return [265, 245, 200, 165, 140, 95, 48, 38, 22, 350, 320, 285][month]
}

/**
 * Your year as a glowing equalizer: a bar per month, springing up in turn. The
 * loudest month gets a gold bar and its hours.
 */
export function MonthEqualizer({ months, year }: { months: number[]; year: number }) {
  const max = Math.max(1, ...months)
  const top = months.indexOf(max)
  const [hovered, setHovered] = useState<number | null>(null)
  const time = (minutes: number): string => durationText(minutes)
  // The month goes where the sentence puts it ("{month} was loudest").
  const [beforeMonth, afterMonth = ''] = t('{month} was loudest').split('{month}')
  return (
    <div className="w-full">
      <Rise>
        <h2 className="font-cozy text-[clamp(38px,4.4vw,70px)] leading-none font-semibold tracking-tight italic">
          {months[top] > 0 ? (
            <>
              {beforeMonth}
              <span className="text-amber-300 capitalize">{new Date(year, top, 1).toLocaleDateString(locale, { month: 'long' })}</span>
              {afterMonth}
            </>
          ) : (
            t('Your year, month by month')
          )}
        </h2>
      </Rise>
      <Rise delay={0.2}>
        <p className="mt-3 text-[16px] text-white/65">{t('How much music you played each month. Point at a bar for its total.')}</p>
      </Rise>
      <div className="mt-12 flex h-[min(42vh,340px)] max-w-[900px] items-end gap-[1.4%]">
        {months.map((minutes, month) => {
          const level = minutes / max
          const isTop = month === top && minutes > 0
          const isHovered = hovered === month
          const hue = monthHue(month)
          return (
            <div
              key={month}
              className="flex h-full flex-1 flex-col items-center justify-end gap-2.5"
              onMouseEnter={() => setHovered(month)}
              onMouseLeave={() => setHovered((h) => (h === month ? null : h))}
            >
              {/* The bars spring up in turn, then stay put; hover one for its hours. */}
              <motion.div
                className="relative w-full origin-bottom"
                style={{ height: `${Math.max(3, level * 100)}%`, opacity: minutes > 0 ? 1 : 0.25 }}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ type: 'spring', stiffness: 120, damping: 11, delay: 0.3 + month * 0.07 }}
              >
                <div
                  className="size-full rounded-t-full rounded-b-md transition-[filter] duration-200"
                  style={{
                    background: isTop
                      ? 'linear-gradient(to top, #b45309, #fcd34d)'
                      : `linear-gradient(to top, hsl(${hue} 70% 30%), hsl(${hue} 85% 62%))`,
                    boxShadow: minutes > 0 ? `0 0 ${isTop ? 34 : 18}px ${isTop ? 'rgba(252,211,77,0.55)' : `hsl(${hue} 85% 55% / 0.35)`}` : undefined,
                    filter: isHovered ? 'brightness(1.3)' : undefined
                  }}
                />
                {/* Above the bar, so it never takes the bar's height. */}
                <AnimatePresence>
                  {(isTop || isHovered) && (
                    <motion.span
                      key={isTop ? 'top' : 'hover'}
                      initial={{ opacity: 0, y: 8, scale: 0.7 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.8, transition: { duration: 0.15 } }}
                      transition={{ type: 'spring', stiffness: 320, damping: 16, delay: isTop && !isHovered ? 1.5 : 0 }}
                      className={cx(
                        'pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 rounded-full px-2.5 py-1 text-[12px] font-black whitespace-nowrap',
                        isTop ? 'bg-amber-300 text-black shadow-[0_0_24px_rgba(252,211,77,0.6)]' : 'bg-white/90 text-black shadow-lg'
                      )}
                    >
                      {time(minutes)}
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.div>
              <motion.span
                className={cx(
                  'text-[11px] font-bold tracking-widest uppercase transition-colors',
                  isTop ? 'text-amber-300' : isHovered ? 'text-white' : 'text-white/50'
                )}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.6 + month * 0.07 }}
              >
                {MONTH(year, month)}
              </motion.span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Your other top songs as a list you can play from: tap one to hear it (from its
 * chorus); the one playing shows moving bars.
 */
export function SongPicker({
  items,
  start,
  playingId,
  onPlay
}: {
  items: { track: UnifiedTrack; plays: number }[]
  start: number
  playingId: string | null
  onPlay: (track: UnifiedTrack) => void
}) {
  return (
    <div>
      <ol className="space-y-0.5">
        {items.map(({ track, plays }, i) => {
          const playing = track.id === playingId
          return (
            // A countdown: the lowest place shows up first, the highest last.
            <Rise key={track.id} delay={0.3 + (items.length - 1 - i) * 0.35}>
              <li>
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation()
                    onPlay(track)
                  }}
                  className={cx(
                    'group flex w-full items-center gap-3 rounded-xl px-2 py-1 text-left text-[15px] transition',
                    playing ? 'bg-white/12' : 'hover:bg-white/8'
                  )}
                >
                  <span className="grid w-7 shrink-0 place-items-center font-mono text-[12px] text-white/45 tabular-nums">
                    {playing ? (
                      <EqualizerBars playing className="text-spotify" />
                    ) : (
                      <>
                        <span className="group-hover:hidden">{String(start + i).padStart(2, '0')}</span>
                        <Play size={14} fill="currentColor" className="hidden text-white group-hover:block" />
                      </>
                    )}
                  </span>
                  <Artwork src={track.artworkUrl} alt="" className="size-8 shrink-0" />
                  <span className="min-w-0 flex-1 truncate">
                    <span className={cx('font-semibold', playing ? 'text-spotify' : 'text-white')}>{track.title}</span>
                    <span className="text-white/50"> — {artistLine(track)}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[13px] text-white/60 tabular-nums">{tn(plays, '{n} play', '{n} plays', { n: number(plays) })}</span>
                </button>
              </li>
            </Rise>
          )
        })}
      </ol>
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6 + items.length * 0.35 }}
        className="mt-3 pl-2 text-[13px] text-white/45"
      >
        {t('Tap a song to hear it.')}
      </motion.p>
    </div>
  )
}
