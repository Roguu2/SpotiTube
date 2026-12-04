import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Disc3, LoaderCircle, Pause, Play, Radio, Volume2, VolumeX, X } from 'lucide-react'
import type { Recap } from '@core/ipc'
import { artistLine } from '@core/types'
import { Artwork } from '@/components/ui/Artwork'
import { Tonearm, VinylRecord, grooveRadius } from './VinylRecord'
import { Sleeve } from './Sleeve'
import { BoxSet, CrateDigging, PickOne, YearInSingles, songOptions, type PickOption } from './chapters'
import { useRecapSoundtrack } from './useRecapSoundtrack'
import { Burst, EASE, Rise, number, personality } from './parts'
import { useRecapStore } from '@/store/useRecapStore'
import { usePlayerStore } from '@/store/usePlayerStore'
import { useAudioEngineStore } from '@/store/useAudioEngineStore'
import { useEmbedLayoutStore } from '@/store/useEmbedLayoutStore'
import { cx } from '@/lib/format'

const CHAPTER_MS = 8_500

interface Chapter {
  code: string
  title: string
  /** Glow behind the record, "r g b". */
  accent: string
  /** Day the needle sits on; null lifts it. */
  needle: number | null
  /** Glide the needle there over the whole chapter (the year playing through). */
  sweep?: boolean
  highlight?: number | null
  label: ReactNode
  ring?: string
  content: ReactNode
  /** The last chapter waits for you. */
  final?: boolean
  /** `stage`: the content takes the whole stage, the record steps aside. */
  layout?: 'record' | 'stage'
  /** A pick-one game; the chapter waits for your answer. `playsPick`: the song you pick plays. */
  quiz?: { question: string; options: PickOption[]; answerId: string; round?: boolean; playsPick?: boolean }
  /** The soundtrack switches to your #1 song here (the big reveal), and stays on it. */
  dropsTopSong?: boolean
  /** Confetti when the chapter opens. */
  burst?: boolean
  /** Shows "grab the record" until you've scratched it. */
  scratchHint?: boolean
}

function hourLabel(hour: number): string {
  return new Date(2000, 0, 1, hour).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
}

/** A number that counts up over `duration`, in step with the needle. */
function CountUp({ to, duration = 1_600, ease = true }: { to: number; duration?: number; ease?: boolean }) {
  const [value, setValue] = useState(0)
  useEffect(() => {
    let frame = 0
    const started = performance.now()
    const tick = (now: number): void => {
      const t = Math.min(1, (now - started) / duration)
      setValue(Math.round(to * (ease ? 1 - (1 - t) ** 3 : t)))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [to, duration, ease])
  return <>{number(value)}</>
}

/** Big italic serif headline, liner-notes style. */
function Headline({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cx('font-cozy text-[clamp(40px,4.6vw,74px)] leading-[0.98] font-semibold tracking-tight italic', className)}>{children}</h2>
}

/** A printed centre label: what a pressing plant would put on the record. */
function PrintedLabel({ top, big, bottom, colors }: { top: string; big: string; bottom?: string; colors: [string, string] }) {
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

function CoverLabel({ src }: { src?: string }) {
  return <Artwork src={src} alt="" className="size-full rounded-none! object-cover" />
}

/** Liner notes with dotted leaders: "02  Nightcall — Kavinsky ········ 295×". */
function LinerList({ rows, start = 1 }: { rows: { title: string; sub: string; value: string }[]; start?: number }) {
  return (
    <ol className="space-y-2.5">
      {rows.map((row, i) => (
        <Rise key={`${row.title}${i}`} delay={0.25 + i * 0.07}>
          <li className="flex items-baseline gap-3 text-[15px]">
            <span className="w-6 shrink-0 font-mono text-[12px] text-white/45 tabular-nums">{String(start + i).padStart(2, '0')}</span>
            <span className="min-w-0 truncate">
              <span className="font-semibold text-white">{row.title}</span>
              <span className="text-white/50"> — {row.sub}</span>
            </span>
            <span className="mb-1 min-w-6 flex-1 border-b border-dotted border-white/25" />
            <span className="shrink-0 font-mono text-[13px] text-white/70 tabular-nums">{row.value}</span>
          </li>
        </Rise>
      ))}
    </ol>
  )
}

/** Top artists set like a festival poster: the headliner huge, everyone else in smaller rows. */
function LineupPoster({ artists }: { artists: Recap['topArtists'] }) {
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

/** Listening through the day as a 24-hour dial. */
function HourDial({ hours, peak }: { hours: number[]; peak: number }) {
  const max = Math.max(1, ...hours)
  const size = 220
  const c = size / 2
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-label="Listening by hour of the day">
      <circle cx={c} cy={c} r={44} className="fill-none stroke-white/10" />
      {hours.map((m, h) => {
        const a = (h / 24) * Math.PI * 2 - Math.PI / 2
        const inner = 50
        const outer = inner + 8 + (m / max) * 50
        return (
          <motion.line
            key={h}
            x1={c + Math.cos(a) * inner}
            y1={c + Math.sin(a) * inner}
            initial={{ x2: c + Math.cos(a) * inner, y2: c + Math.sin(a) * inner }}
            animate={{ x2: c + Math.cos(a) * outer, y2: c + Math.sin(a) * outer }}
            transition={{ duration: 0.9, delay: 0.4 + h * 0.03, ease: EASE }}
            strokeWidth={h === peak ? 7 : 5}
            strokeLinecap="round"
            className={h === peak ? 'stroke-amber-300' : 'stroke-white/45'}
          />
        )
      })}
      {[0, 6, 12, 18].map((h) => {
        const a = (h / 24) * Math.PI * 2 - Math.PI / 2
        return (
          <text key={h} x={c + Math.cos(a) * 30} y={c + Math.sin(a) * 30 + 4} textAnchor="middle" className="fill-white/50 text-[10px] font-bold">
            {h}
          </text>
        )
      })}
    </svg>
  )
}

function Kicker({ children }: { children: ReactNode }) {
  return <p className="text-[12px] font-bold tracking-[0.3em] text-white/50 uppercase">{children}</p>
}

/** Width of the Now spinning card when it holds YouTube's player (16:9). */
const SPINNING_VIDEO_WIDTH = 300

/**
 * What plays now, in the corner of the stage. When YouTube's own player is the one
 * playing, the video sits in this card instead of floating over the Recap.
 */
function NowSpinning({ onSize }: { onSize: (size: { width: number; height: number }) => void }) {
  const current = usePlayerStore((s) => s.current)
  const embed = useAudioEngineStore((s) => s.backend === 'embed')
  const setStageSlot = useEmbedLayoutStore((s) => s.setStageSlot)
  const card = useRef<HTMLDivElement>(null)

  // The chapters keep clear of the card, whatever its size (video or not).
  useEffect(() => {
    const el = card.current
    if (!el) {
      onSize({ width: 0, height: 0 })
      return
    }
    const observer = new ResizeObserver(() => onSize({ width: el.offsetWidth, height: el.offsetHeight }))
    observer.observe(el)
    return () => {
      observer.disconnect()
      onSize({ width: 0, height: 0 })
    }
  }, [current !== null, onSize])

  if (!current) return null
  return (
    <motion.div
      ref={card}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: EASE }}
      className="absolute right-8 bottom-4 z-10 overflow-hidden rounded-xl border border-white/10 bg-black/45 backdrop-blur-md"
      style={{ width: embed ? SPINNING_VIDEO_WIDTH : undefined }}
    >
      {embed && <div ref={setStageSlot} aria-hidden="true" className="aspect-video w-full bg-black/60" />}
      <div className="flex max-w-[300px] items-center gap-3 px-3 py-2.5">
        {!embed && <Artwork src={current.artworkUrl} alt="" className="size-10 shrink-0" />}
        <div className="min-w-0">
          <p className="text-[9.5px] font-bold tracking-[0.25em] text-white/45 uppercase">Now spinning</p>
          <p className="truncate text-[13px] font-semibold">{current.title}</p>
          <p className="truncate text-[12px] text-white/55">{artistLine(current)}</p>
        </div>
      </div>
    </motion.div>
  )
}

/** A stable order for a game's options, so they don't reshuffle when the chapters are rebuilt. */
function stableShuffle<T extends { id: string }>(items: T[], seed: number): T[] {
  const hash = (text: string): number => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0) + seed) % 1_000_003, 7)
  return [...items].sort((a, b) => hash(a.id) - hash(b.id))
}

function percentChange(now: number, before: number): number {
  return Math.round(((now - before) / before) * 100)
}

/** A small rounded tag for a single fact, instead of a sentence. */
function Chip({ children, tone = 'plain' }: { children: ReactNode; tone?: 'plain' | 'gold' }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[14px] font-bold',
        tone === 'gold' ? 'bg-amber-300 text-black' : 'bg-white/12 text-white/90'
      )}
    >
      {children}
    </span>
  )
}

function Chips({ children, delay = 0.6 }: { children: ReactNode; delay?: number }) {
  return (
    <Rise delay={delay} className="mt-7 flex flex-wrap gap-2.5">
      {children}
    </Rise>
  )
}

function buildChapters(recap: Recap, genres: string[] | null, previous: Recap | null): Chapter[] {
  const total = recap.days.length
  const year = recap.year
  const activeDays = recap.days.filter((m) => m > 0).length
  const biggest = recap.days.reduce((best, m, i) => (m > recap.days[best] ? i : best), 0)
  const [top, ...rest] = recap.topTracks
  const headliner = recap.topArtists[0]
  const vibe = recap.peakHour !== null ? personality(recap.peakHour) : null
  const chapters: Omit<Chapter, 'code'>[] = []
  const pool = recap.topTracks.map((t) => t.track)

  chapters.push({
    title: 'Drop the needle',
    accent: '168 85 247',
    needle: 0,
    scratchHint: true,
    label: <PrintedLabel top="SpotiTube" big={String(year)} bottom="33⅓ RPM" colors={['#f5d0fe', '#c084fc']} />,
    ring: `SPOTITUBE PRESSINGS · ${year} · SIDE A · `,
    content: (
      <Rise>
        <p className="font-cozy text-[clamp(90px,11vw,180px)] leading-[0.85] font-bold tracking-tighter italic">{year}</p>
        <p className="font-cozy mt-3 text-[clamp(28px,3vw,46px)] font-semibold italic text-white/85">pressed on vinyl.</p>
      </Rise>
    )
  })

  if (recap.firstTrack) {
    const first = recap.firstTrack
    chapters.push({
      title: 'Track one',
      accent: '45 212 191',
      needle: 2,
      label: <CoverLabel src={first.track.artworkUrl} />,
      ring: `TRACK ONE · ${year} · `,
      content: (
        <>
          <Rise>
            <Kicker>Your first song of {year}</Kicker>
          </Rise>
          <Rise delay={0.2}>
            <Headline className="mt-4 line-clamp-2">{first.track.title}</Headline>
            <p className="mt-3 text-[20px] text-white/65">{artistLine(first.track)}</p>
          </Rise>
          <Chips>
            <Chip>{new Date(first.at).toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}</Chip>
          </Chips>
        </>
      )
    })
  }

  const change = previous && previous.minutes > 0 ? percentChange(recap.minutes, previous.minutes) : null
  chapters.push({
    title: 'Running time',
    accent: '52 211 153',
    needle: total,
    sweep: true,
    label: <PrintedLabel top="Running time" big={`${number(Math.round(recap.minutes / 60))}h`} bottom={String(year)} colors={['#bbf7d0', '#34d399']} />,
    content: (
      <>
        <Rise>
          <p className="font-cozy text-[clamp(72px,9vw,150px)] leading-none font-bold tracking-tight tabular-nums">
            <CountUp to={recap.minutes} duration={CHAPTER_MS - 1_500} ease={false} />
          </p>
          <p className="mt-1 text-[22px] font-bold text-white/80">minutes</p>
        </Rise>
        <Chips delay={0.8}>
          <Chip>{number(recap.uniqueTracks)} songs</Chip>
          <Chip>{number(recap.uniqueArtists)} artists</Chip>
          <Chip>{number(activeDays)} days</Chip>
          {change !== null && (
            <Chip tone="gold">
              {change >= 0 ? '+' : '−'}
              {number(Math.abs(change))}% vs {previous?.year}
            </Chip>
          )}
        </Chips>
      </>
    )
  })

  chapters.push({
    title: 'The box set',
    accent: '232 121 249',
    needle: total * 0.2,
    layout: 'stage',
    label: null,
    content: <BoxSet minutes={recap.minutes} />
  })

  if (top && new Set(pool.map((t) => t.artworkUrl)).size >= 3) {
    const covers = new Set([top.track.artworkUrl])
    const others = stableShuffle(pool.slice(1, 10), year)
      .filter((t) => (covers.has(t.artworkUrl) ? false : (covers.add(t.artworkUrl), true)))
      .slice(0, 2)
    chapters.push({
      title: 'Quick quiz',
      accent: '250 204 21',
      needle: total * 0.28,
      layout: 'stage',
      label: null,
      quiz: {
        question: 'Your most played song?',
        options: songOptions(stableShuffle([top.track, ...others], year + 1)),
        answerId: top.track.id,
        playsPick: true
      },
      content: null
    })
  }

  if (top) {
    chapters.push({
      title: 'Heavy rotation',
      accent: '251 113 133',
      needle: total * 0.35,
      dropsTopSong: true,
      burst: true,
      label: <CoverLabel src={top.track.artworkUrl} />,
      ring: `${top.track.title.toUpperCase()} · ON REPEAT · `,
      content: (
        <>
          <Rise>
            <Kicker>Your #1 song</Kicker>
          </Rise>
          <Rise delay={0.2}>
            <Headline className="mt-4 line-clamp-2">{top.track.title}</Headline>
            <p className="mt-3 text-[20px] text-white/65">{artistLine(top.track)}</p>
          </Rise>
          <Chips>
            <Chip tone="gold">{number(top.plays)} plays</Chip>
            <Chip>{number(top.minutes)} min</Chip>
          </Chips>
        </>
      )
    })
  }

  if (rest.length) {
    chapters.push({
      title: 'Deep cuts',
      accent: '251 146 60',
      needle: total * 0.5,
      label: <CoverLabel src={rest[0].track.artworkUrl} />,
      content: (
        <div className="w-full max-w-[540px]">
          <Rise>
            <Headline>Also on repeat</Headline>
          </Rise>
          <div className="mt-7">
            <LinerList
              start={2}
              rows={rest.slice(0, 5).map((t) => ({ title: t.track.title, sub: artistLine(t.track), value: `${number(t.plays)}×` }))}
            />
          </div>
        </div>
      )
    })
  }

  if (recap.topArtists.length >= 3) {
    chapters.push({
      title: 'Who’s #1?',
      accent: '244 114 182',
      needle: total * 0.54,
      layout: 'stage',
      label: null,
      quiz: {
        question: 'Your #1 artist?',
        options: stableShuffle(
          recap.topArtists.slice(0, 3).map((a) => ({ id: a.name, title: a.name, artworkUrl: a.artworkUrl })),
          year + 2
        ),
        answerId: recap.topArtists[0].name,
        round: true
      },
      content: null
    })
    chapters.push({
      title: 'Crate digging',
      accent: '217 119 6',
      needle: total * 0.58,
      layout: 'stage',
      label: null,
      content: <CrateDigging artists={recap.topArtists} />
    })
  }

  if (headliner) {
    chapters.push({
      title: 'Headliner',
      accent: '56 189 248',
      needle: total * 0.62,
      burst: true,
      label: <CoverLabel src={headliner.artworkUrl} />,
      ring: `HEADLINING · ${headliner.name.toUpperCase()} · `,
      content: (
        <div className="w-full">
          <Rise>
            <Kicker>Your {year} lineup</Kicker>
          </Rise>
          <div className="mt-6">
            <LineupPoster artists={recap.topArtists} />
          </div>
          <Chips delay={1}>
            <Chip tone="gold">{number(headliner.minutes)} min</Chip>
          </Chips>
        </div>
      )
    })
  }

  chapters.push({
    title: 'Your sound',
    accent: '163 230 53',
    needle: total * 0.72,
    label: <PrintedLabel top="Your sound" big={genres === null ? '…' : (genres[0] ?? 'Your own')} colors={['#ecfccb', '#a3e635']} />,
    ring: genres?.length ? `${genres.join(' · ').toUpperCase()} · ` : undefined,
    content:
      genres === null ? (
        <div className="flex items-center gap-3 text-white/60">
          <LoaderCircle size={20} className="animate-spin" /> Listening…
        </div>
      ) : !genres.length ? (
        // Kept even without genres, so the chapters after it don't shift while you're on them.
        <Rise>
          <Headline>Too eclectic to label.</Headline>
        </Rise>
      ) : (
        <div>
          {genres.map((genre, i) => (
            <motion.p
              key={genre}
              initial={{ opacity: 0, x: i % 2 ? 80 : -80, rotate: i % 2 ? 4 : -4 }}
              animate={{ opacity: 1 - i * 0.15, x: 0, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 120, damping: 12, delay: 0.1 + i * 0.15 }}
              className="font-cozy leading-[1.04] font-semibold tracking-tight capitalize italic"
              style={{ fontSize: `clamp(${30 - i * 3}px, ${5.4 - i * 0.7}vw, ${92 - i * 12}px)` }}
            >
              {genre}
            </motion.p>
          ))}
        </div>
      )
  })

  if (recap.months.filter((m) => m > 0).length >= 2) {
    chapters.push({
      title: 'Twelve singles',
      accent: '96 165 250',
      needle: total * 0.77,
      layout: 'stage',
      label: null,
      content: <YearInSingles months={recap.months} year={year} />
    })
  }

  if (vibe && recap.peakHour !== null) {
    chapters.push({
      title: vibe.title,
      accent: recap.peakHour >= 17 || recap.peakHour < 5 ? '129 140 248' : '251 191 36',
      needle: total * 0.82,
      label: <PrintedLabel top="Peak hour" big={hourLabel(recap.peakHour)} colors={['#e0e7ff', '#818cf8']} />,
      content: (
        <div className="flex items-center gap-10">
          <div>
            <Rise>
              <Headline>{vibe.title}</Headline>
            </Rise>
            <Chips delay={0.4}>
              <Chip tone="gold">Peak {hourLabel(recap.peakHour)}</Chip>
            </Chips>
          </div>
          <Rise delay={0.2} className="shrink-0">
            <HourDial hours={recap.hours} peak={recap.peakHour} />
          </Rise>
        </div>
      )
    })
  }

  if (recap.biggestDay) {
    const date = new Date(year, 0, 1 + biggest)
    chapters.push({
      title: 'The loudest day',
      accent: '244 244 245',
      needle: biggest + 0.5,
      highlight: biggest,
      label: (
        <PrintedLabel top="Loudest day" big={date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} colors={['#fafafa', '#a1a1aa']} />
      ),
      content: (
        <>
          <Rise>
            <Kicker>Your loudest day</Kicker>
          </Rise>
          <Rise delay={0.2}>
            <Headline className="mt-4 first-letter:uppercase">
              {date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
            </Headline>
          </Rise>
          <Chips>
            <Chip tone="gold">{number(recap.biggestDay.minutes)} min</Chip>
            {recap.longestStreak > 1 && <Chip>{number(recap.longestStreak)}-day streak</Chip>}
          </Chips>
        </>
      )
    })
  }

  if (recap.topStations.length) {
    const [station] = recap.topStations
    chapters.push({
      title: 'On air',
      accent: '248 113 113',
      needle: total * 0.93,
      label: <CoverLabel src={station.track.artworkUrl} />,
      ring: `LIVE · ${station.track.title.toUpperCase()} · `,
      content: (
        <>
          <Rise>
            <Kicker>
              <span className="inline-flex items-center gap-2">
                <Radio size={13} /> Your top station
              </span>
            </Kicker>
          </Rise>
          <Rise delay={0.2}>
            <Headline className="mt-4 line-clamp-2">{station.track.title}</Headline>
          </Rise>
          <Chips>
            <Chip tone="gold">{number(recap.radioMinutes)} min of radio</Chip>
          </Chips>
        </>
      )
    })
  }

  chapters.push({ title: 'Hidden track', accent: '250 204 21', needle: null, final: true, burst: true, label: null, content: null })

  // Side A, then Side B, like a real record; the sleeve is the hidden track at the end.
  const half = Math.ceil((chapters.length - 1) / 2)
  return chapters.map((chapter, i) => ({
    ...chapter,
    code: chapter.final ? '∞' : i < half ? `A${i + 1}` : `B${i - half + 1}`
  }))
}

/**
 * The end-of-year Recap as a record: your year pressed into the grooves of a
 * spinning disc, the tonearm travelling through it as each liner-notes chapter
 * plays, and a sleeve at the end made from your listening.
 */
export function RecapView() {
  const recap = useRecapStore((s) => s.recap)
  const status = useRecapStore((s) => s.status)
  const genres = useRecapStore((s) => s.genres)
  const year = useRecapStore((s) => s.year)
  const previousYear = useRecapStore((s) => s.previous)
  const soundOn = useRecapStore((s) => s.soundOn)
  const toggleSound = useRecapStore((s) => s.toggleSound)
  const close = useRecapStore((s) => s.close)
  const [index, setIndex] = useState(0)
  const [lifted, setLifted] = useState(false)
  const [dropped, setDropped] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState({ width: 1000, height: 700 })
  /** Answers to the pick-one games, by chapter. */
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [scratched, setScratched] = useState(false)
  /** Room the Now spinning card takes in the stage's bottom right corner. */
  const [card, setCard] = useState({ width: 0, height: 0 })
  /** Text beside the record ends above the card; full-stage chapters and the sleeve keep left of it. */
  const clearBelow = card.height ? card.height + 28 : 0
  const clearRight = card.width ? card.width + 56 : 0

  const chapters = useMemo(() => (recap ? buildChapters(recap, genres, previousYear) : []), [recap, genres, previousYear])
  const chapter = chapters[Math.min(index, chapters.length - 1)]
  const picked = chapter ? (answers[chapter.code] ?? null) : null
  const waiting = !!chapter?.quiz && picked === null

  // The soundtrack is a mix of your top songs that plays on by itself, each song in full.
  // It changes only twice: your #1 drops in at its reveal, and a song you pick in the quiz plays.
  const mix = useMemo(() => recap?.topTracks.map((t) => t.track) ?? [], [recap])
  const revealAt = chapters.findIndex((c) => c.dropsTopSong)
  const pickedSong = chapter?.quiz?.playsPick && picked ? mix.find((t) => t.id === picked) : undefined
  const sound = !recap || !chapter ? undefined : (pickedSong ?? (revealAt >= 0 && index >= revealAt ? mix[0] : (mix[1] ?? mix[0])))
  const beforeReveal = revealAt >= 0 && index < revealAt
  useRecapSoundtrack({
    sound,
    // Your #1 stays out of the mix until its reveal, so the quiz isn't given away.
    then: beforeReveal ? mix.filter((t) => t.id !== mix[0]?.id) : mix,
    lifted: lifted || !dropped,
    enabled: soundOn && !!recap,
    label: `Your ${year ?? ''} Recap`
  })

  useEffect(() => {
    setIndex(0)
    setDropped(false)
    // Let the record spin up before the needle lands.
    const timer = window.setTimeout(() => setDropped(true), 900)
    return () => window.clearTimeout(timer)
  }, [recap])

  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const observer = new ResizeObserver(([entry]) => setStage({ width: entry.contentRect.width, height: entry.contentRect.height }))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const next = (): void => setIndex((i) => Math.min(i + 1, chapters.length - 1))
  const previous = (): void => setIndex((i) => Math.max(i - 1, 0))

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') close()
      else if (event.key === 'ArrowRight') next()
      else if (event.key === 'ArrowLeft') previous()
      else if (event.key === ' ') {
        event.preventDefault()
        setLifted((l) => !l)
      } else return
      event.stopPropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  const size = Math.max(260, Math.min(stage.height * 0.82, stage.width * 0.42))
  const total = recap?.days.length ?? 365
  const needleAt = !chapter || lifted || !dropped || chapter.needle === null ? null : grooveRadius(chapter.needle, total)
  const sides: [string, Chapter[]][] = [
    ['Side A', chapters.filter((c) => c.code.startsWith('A'))],
    ['Side B', chapters.filter((c) => !c.code.startsWith('A'))]
  ]

  return (
    <motion.section
      aria-label={`Your ${year ?? ''} Recap`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
      className="absolute inset-0 isolate z-[25] flex flex-col overflow-hidden bg-[#0b0a0c] text-white"
    >
      {/* Coloured light behind the record, changing with each chapter, and a film of grain over everything. */}
      <AnimatePresence>
        {chapter && (
          <motion.div
            key={chapter.code}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.4 }}
            aria-hidden="true"
            className="absolute inset-0 -z-10"
            style={{
              background: `radial-gradient(46% 64% at 26% 52%, rgb(${chapter.accent} / 0.30), transparent 70%), radial-gradient(36% 40% at 88% 12%, rgb(${chapter.accent} / 0.10), transparent 70%)`
            }}
          />
        )}
      </AnimatePresence>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.08] mix-blend-overlay"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")"
        }}
      />

      <header className="relative z-10 flex items-center gap-3 px-8 pt-5">
        <Disc3 size={18} className="text-white/60" />
        <span className="text-[11px] font-bold tracking-[0.3em] text-white/60 uppercase">SpotiTube Pressings · {year}</span>
        <div className="flex-1" />
        <button
          type="button"
          onClick={toggleSound}
          aria-pressed={soundOn}
          title={soundOn ? 'Your songs play as you go through your year' : 'Play your songs as you go through your year'}
          className="flex items-center gap-2 rounded-full px-3 py-1.5 text-[12px] font-semibold text-white/70 transition hover:bg-white/10 hover:text-white"
        >
          {soundOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
          {soundOn ? 'Soundtrack on' : 'Soundtrack off'}
        </button>
        {chapter && !chapter.final && (
          <button
            type="button"
            onClick={() => setLifted((l) => !l)}
            className="flex items-center gap-2 rounded-full px-3 py-1.5 text-[12px] font-semibold text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            {lifted ? <Play size={14} /> : <Pause size={14} />}
            {lifted ? 'Drop the needle' : 'Lift the needle'}
          </button>
        )}
        <button
          type="button"
          aria-label="Close Recap (Esc)"
          onClick={close}
          className="rounded-full p-1.5 text-white/70 transition hover:bg-white/10 hover:text-white"
        >
          <X size={20} />
        </button>
      </header>

      <div ref={stageRef} className="relative min-h-0 flex-1">
        {!recap || !chapter ? (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
            {status === 'loading' ? (
              <>
                <Disc3 size={34} className="animate-spin text-white/70" />
                <p className="text-[14px] text-white/60">Pressing your record…</p>
              </>
            ) : (
              <p className="max-w-[420px] text-[15px] text-white/70">
                {status === 'empty'
                  ? `Not much listening in ${year} yet. Play some music and come back for your Recap.`
                  : "Couldn't load your Recap."}
              </p>
            )}
          </div>
        ) : chapter.final ? (
          // The sleeve keeps left of the Now spinning card.
          <div className="h-full" style={{ paddingRight: clearRight }}>
            <Sleeve recap={recap} genres={genres} size={Math.max(240, Math.min(stage.height * 0.72, (stage.width - clearRight - 60) / 2.55, 430))} />
          </div>
        ) : chapter.layout === 'stage' ? (
          <div className="relative flex h-full items-center pl-[6vw]" style={{ paddingRight: Math.max(clearRight, 40) }}>
            <motion.div
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 0.9, scale: 1 }}
              transition={{ duration: 0.8, ease: EASE }}
              className="pointer-events-none absolute top-4 right-[4vw]"
              aria-hidden="true"
            >
              <VinylRecord size={96} days={recap.days} spinning={!lifted} />
            </motion.div>
            <div className="relative w-full min-w-0 cursor-pointer select-none" onClick={() => !waiting && next()}>
              <AnimatePresence mode="wait">
                <motion.div key={chapter.code} exit={{ opacity: 0, x: -30, filter: 'blur(8px)' }} transition={{ duration: 0.35 }}>
                  <Rise>
                    <p className="mb-5 flex items-center gap-3 font-mono text-[12px] tracking-[0.2em] text-white/50 uppercase">
                      <span className="rounded border border-white/25 px-1.5 py-0.5 text-white/85">{chapter.code}</span>
                      {chapter.title}
                    </p>
                  </Rise>
                  {chapter.quiz ? (
                    <PickOne
                      question={chapter.quiz.question}
                      options={chapter.quiz.options}
                      answerId={chapter.quiz.answerId}
                      round={chapter.quiz.round}
                      picked={picked}
                      onPick={(id) => setAnswers((a) => ({ ...a, [chapter.code]: id }))}
                    />
                  ) : (
                    chapter.content
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        ) : (
          <div className="grid h-full grid-cols-[auto_minmax(0,1fr)] items-center gap-[5vw] px-[5vw]">
            <motion.div
              initial={{ x: -160, opacity: 0, rotate: -50 }}
              animate={{ x: 0, opacity: 1, rotate: 0 }}
              transition={{ duration: 1.3, ease: EASE }}
              className="relative"
              style={{ width: size, height: size }}
            >
              <VinylRecord
                size={size}
                days={recap.days}
                highlight={chapter.highlight ?? null}
                spinning={!lifted}
                ring={chapter.ring}
                scratchable
                onScratch={() => setScratched(true)}
                label={
                  <AnimatePresence initial={false}>
                    <motion.div
                      key={chapter.code}
                      initial={{ opacity: 0, scale: 1.2 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.8, ease: EASE }}
                      className="absolute inset-0"
                    >
                      {chapter.label}
                    </motion.div>
                  </AnimatePresence>
                }
              />
              <Tonearm size={size} at={needleAt} duration={chapter.sweep && !lifted ? (CHAPTER_MS - 1_500) / 1000 : 1.4} />
              <AnimatePresence>
                {chapter.scratchHint && !scratched && (
                  <motion.p
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: [0, -4, 0] }}
                    exit={{ opacity: 0, transition: { duration: 0.3 } }}
                    transition={{ y: { duration: 1.6, repeat: Infinity }, opacity: { delay: 1.6 } }}
                    className="pointer-events-none absolute -bottom-9 left-1/2 -translate-x-1/2 rounded-full bg-white/10 px-3.5 py-1.5 text-[12.5px] font-bold whitespace-nowrap text-white/85 backdrop-blur"
                  >
                    ↻ Grab the record and scratch it
                  </motion.p>
                )}
              </AnimatePresence>
            </motion.div>

            <div className="relative min-w-0 cursor-pointer select-none" style={{ paddingBottom: clearBelow }} onClick={next}>
              <AnimatePresence mode="wait">
                <motion.div key={chapter.code} exit={{ opacity: 0, x: -30, filter: 'blur(8px)' }} transition={{ duration: 0.35 }}>
                  <Rise>
                    <p className="mb-5 flex items-center gap-3 font-mono text-[12px] tracking-[0.2em] text-white/50 uppercase">
                      <span className="rounded border border-white/25 px-1.5 py-0.5 text-white/85">{chapter.code}</span>
                      {chapter.title}
                    </p>
                  </Rise>
                  {chapter.content}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        )}
        {recap && chapter?.burst && <Burst key={`burst-${chapter.code}`} pieces={chapter.final ? 70 : 50} />}
        {recap && chapter && <NowSpinning onSize={setCard} />}
      </div>

      {chapter && (
        <footer className="relative z-10 flex items-center gap-6 overflow-x-auto border-t border-white/8 px-8 py-3.5">
          {sides.map(([side, list]) => (
            <div key={side} className="flex shrink-0 items-center gap-1">
              <span className="mr-1.5 font-mono text-[10.5px] tracking-[0.25em] text-white/35 uppercase">{side}</span>
              {list.map((c) => {
                const i = chapters.indexOf(c)
                const active = i === index
                return (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-current={active ? 'step' : undefined}
                    aria-label={`${c.code} ${c.title}`}
                    title={c.title}
                    className={cx(
                      'relative overflow-hidden rounded-full px-2.5 py-1 text-[11.5px] font-semibold whitespace-nowrap transition',
                      active ? 'bg-white/14 text-white' : i < index ? 'text-white/55 hover:text-white' : 'text-white/35 hover:text-white/80'
                    )}
                  >
                    {/* Only the chapter you're on is spelled out; the rest are their track numbers. */}
                    <span className="font-mono text-[10px] opacity-60">{c.code}</span>
                    {active && <> {c.title}</>}
                    {active && !c.final && (
                      <span
                        key={`${c.code}-${index}`}
                        className="absolute bottom-0 left-0 h-0.5 bg-white/80"
                        style={{
                          animation: `st-recap-progress ${CHAPTER_MS}ms linear forwards`,
                          // The quiz waits for your answer.
                          animationPlayState: lifted || waiting ? 'paused' : 'running'
                        }}
                        onAnimationEnd={(event) => {
                          // Only this bar finishing moves on, not an animation inside it.
                          if (event.target === event.currentTarget && event.animationName === 'st-recap-progress') next()
                        }}
                      />
                    )}
                  </button>
                )
              })}
            </div>
          ))}
        </footer>
      )}
    </motion.section>
  )
}
