import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Disc3, LoaderCircle, Pause, Play, Radio, Volume2, VolumeX, X } from 'lucide-react'
import type { Recap } from '@core/ipc'
import { artistLine, type UnifiedTrack } from '@core/types'
import { Artwork } from '@/components/ui/Artwork'
import { Tonearm, VinylRecord, grooveRadius } from './VinylRecord'
import { Sleeve } from './Sleeve'
import { CrateDigging, MonthEqualizer, PickOne, SongPicker, songOptions, type PickOption } from './chapters'
import { useRecapSoundtrack } from './useRecapSoundtrack'
import { Burst, EASE, Rise, comparison, duration, durationText, number, personality } from './parts'
import { Aurora, CoverTunnel, FloatingCovers, Odometer, RisingLetters, SpotlightDust, usePalette } from './effects'
import { playSpinDown } from './vinylSounds'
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
  /** A pick-one game; the chapter waits for your answer. `plays`: the song that starts once you've answered. */
  quiz?: { question: string; options: PickOption[]; answerId: string; round?: boolean; plays?: UnifiedTrack }
  /** The soundtrack switches to your #1 song here (the big reveal), and stays on it. */
  dropsTopSong?: boolean
  /** The soundtrack moves on to this song when you reach the chapter (after its intro), and stays on it. */
  song?: UnifiedTrack
  /** Confetti when the chapter opens. */
  burst?: boolean
  /** Shows "grab the record" until you've scratched it. */
  scratchHint?: boolean
  /** The cover the background's colours come from (otherwise the song playing). */
  cover?: string
  /** A short film before the chapter: covers rushing past, or the record winding down. */
  intro?: 'tunnel' | 'spin-down'
  /** Your covers drift up behind the chapter, like memories. */
  floaters?: boolean
  /** Songs you can tap to hear, listed under the chapter's text. */
  songList?: { start: number; items: { track: UnifiedTrack; plays: number }[] }
}

/** How long a chapter's intro film runs. */
const INTRO_MS: Record<NonNullable<Chapter['intro']>, number> = { tunnel: 3_400, 'spin-down': 2_800 }

function hourLabel(hour: number): string {
  return new Date(2000, 0, 1, hour).toLocaleTimeString(undefined, { hour: 'numeric' })
}

/** Big italic serif headline, liner-notes style. Plain text comes in word by word. */
function Headline({ children, className }: { children: ReactNode; className?: string }) {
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

/** Listening through the day: a bar per hour, the busiest in gold, times underneath. */
function HourBars({ hours, peak }: { hours: number[]; peak: number }) {
  const max = Math.max(1, ...hours)
  const [hovered, setHovered] = useState<number | null>(null)
  return (
    <div aria-label="Listening by hour of the day">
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
                      {minutes > 0 ? `${durationText(minutes)} of music` : 'no music'}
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
        Point at a bar to see that hour.
      </motion.p>
    </div>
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
          <p className="text-[9.5px] font-bold tracking-[0.25em] text-white/45 uppercase">Now playing</p>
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
function Quip({ children, delay = 1.6 }: { children: ReactNode; delay?: number }) {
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

function Chips({ children, delay = 0.6 }: { children: ReactNode; delay?: number }) {
  return (
    <Rise delay={delay} className="mt-7 flex max-w-[600px] flex-wrap gap-2.5">
      {children}
    </Rise>
  )
}

/** One of your songs in a genre: cover, title and artist. */
function GenreSong({ song, delay, plain = false }: { song: UnifiedTrack; delay: number; plain?: boolean }) {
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

/** "From pop to thrash metal": your top genre against the one furthest from it (sharing no word). */
function rangeLine(genres: string[]): string {
  const words = new Set(genres[0].toLowerCase().split(/[\s-]+/))
  const far = [...genres.slice(1)].reverse().find((g) => !g.toLowerCase().split(/[\s-]+/).some((w) => words.has(w)))
  return far ? `From ${genres[0]} to ${far}. That's range.` : 'You know exactly what you like.'
}

const STICKER_TONES = ['#bef264', '#fde68a', '#f9a8d4', '#a5f3fc', '#ddd6fe']

/** A genre as a sticker slapped onto the sleeve: the bigger, the more you played it. */
function GenreSticker({ genre, rank, delay }: { genre: string; rank: number; delay: number }) {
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

function buildChapters(recap: Recap, genres: string[] | null, genreSongs: Record<string, UnifiedTrack[]>, previous: Recap | null): Chapter[] {
  const total = recap.days.length
  const year = recap.year
  const activeDays = recap.days.filter((m) => m > 0).length
  const biggest = recap.days.reduce((best, m, i) => (m > recap.days[best] ? i : best), 0)
  const [top, ...rest] = recap.topTracks
  const headliner = recap.topArtists[0]
  const vibe = recap.peakHour !== null ? personality(recap.peakHour) : null
  const chapters: Omit<Chapter, 'code'>[] = []
  const pool = recap.topTracks.map((t) => t.track)
  // The soundtrack moves on every few chapters, each time to a song you haven't heard in it yet.
  // Your #1 is kept for its reveal.
  const heard = new Set<string>(top ? [top.track.id] : [])
  // The year's first song is kept for Track one, and your #2 for Deep cuts.
  const firstSong = recap.firstTrack && recap.firstTrack.track.id !== top?.track.id ? recap.firstTrack.track : undefined
  for (const kept of [firstSong, rest[0]?.track]) if (kept) heard.add(kept.id)
  const fresh = (preferred?: UnifiedTrack): UnifiedTrack | undefined => {
    const song = preferred && !heard.has(preferred.id) ? preferred : pool.find((t) => !heard.has(t.id))
    if (song) heard.add(song.id)
    return song
  }

  chapters.push({
    title: `Hello, ${year}`,
    accent: '168 85 247',
    needle: 0,
    song: fresh(),
    scratchHint: true,
    label: <PrintedLabel top="SpotiTube" big={String(year)} colors={['#f5d0fe', '#c084fc']} />,
    ring: `SPOTITUBE RECAP · ${year} · `,
    content: (
      <Rise>
        <p className="font-cozy text-[clamp(90px,11vw,180px)] leading-[0.85] font-bold tracking-tighter italic">
          <RisingLetters text={String(year)} delay={0.6} stagger={0.16} />
        </p>
        <Rise delay={1.5}>
          <p className="font-cozy mt-3 text-[clamp(28px,3vw,46px)] font-semibold italic text-white/85">your year in music.</p>
        </Rise>
      </Rise>
    )
  })

  if (recap.firstTrack) {
    const first = recap.firstTrack
    chapters.push({
      title: 'Where it began',
      floaters: true,
      accent: '45 212 191',
      needle: 2,
      // The first song of your year plays (unless it's your #1, which waits for its reveal).
      song: firstSong,
      cover: first.track.artworkUrl,
      label: <CoverLabel src={first.track.artworkUrl} />,
      ring: `FIRST SONG · ${year} · `,
      content: (
        <>
          <Rise>
            <Kicker>The first song you played in {year}</Kicker>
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
  const listened = duration(recap.minutes)
  const compare = comparison(recap.minutes)
  chapters.push({
    title: 'Time well spent',
    accent: '52 211 153',
    needle: total,
    sweep: true,
    label: <PrintedLabel top="Listened" big={`${number(Math.round(recap.minutes / 60))}h`} bottom={String(year)} colors={['#bbf7d0', '#34d399']} />,
    content: (
      <>
        <Rise>
          <Kicker>This year you listened for</Kicker>
        </Rise>
        <Rise delay={0.1}>
          <p className="font-cozy mt-3 text-[clamp(72px,9vw,150px)] leading-none font-bold tracking-tight tabular-nums">
            <Odometer value={listened.value} />
          </p>
          <p className="font-cozy mt-1 text-[30px] font-semibold text-white/85 italic">{listened.unit}</p>
        </Rise>
        {compare && (
          <Rise delay={1.4}>
            <p className="mt-4 text-[18px] text-white/75">{compare}</p>
          </Rise>
        )}
        <Chips delay={0.8}>
          <Chip>{number(recap.uniqueTracks)} different songs</Chip>
          <Chip>{number(recap.uniqueArtists)} artists</Chip>
          <Chip>music on {number(activeDays)} days</Chip>
          {change !== null && (
            <Chip tone="gold">
              {change >= 0 ? '▲' : '▼'} {number(Math.abs(change))}% {change >= 0 ? 'more' : 'less'} than {previous?.year}
            </Chip>
          )}
        </Chips>
        <Quip delay={2.4}>
          {recap.minutes >= 1440
            ? `That's ${number(Math.round(recap.minutes / 1440))} full days. Hope you blinked.`
            : 'Every minute counts. Literally, we counted.'}
        </Quip>
      </>
    )
  })

  if (top && new Set(pool.map((t) => t.artworkUrl)).size >= 3) {
    const covers = new Set([top.track.artworkUrl])
    const others = stableShuffle(pool.slice(1, 10), year)
      .filter((t) => (covers.has(t.artworkUrl) ? false : (covers.add(t.artworkUrl), true)))
      .slice(0, 2)
    chapters.push({
      title: 'Pop quiz',
      accent: '250 204 21',
      needle: total * 0.28,
      layout: 'stage',
      label: null,
      quiz: {
        question: 'Your most played song?',
        options: songOptions(stableShuffle([top.track, ...others], year + 1)),
        answerId: top.track.id,
        // Whatever you pick, the right answer plays: your #1.
        plays: top.track
      },
      content: null
    })
  }

  if (top) {
    chapters.push({
      title: 'Your obsession',
      floaters: true,
      accent: '251 113 133',
      needle: total * 0.35,
      dropsTopSong: true,
      burst: true,
      intro: 'tunnel',
      cover: top.track.artworkUrl,
      label: <CoverLabel src={top.track.artworkUrl} />,
      ring: `${top.track.title.toUpperCase()} · YOUR #1 · `,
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
            <Chip tone="gold">played {number(top.plays)} times</Chip>
            <Chip>{durationText(top.minutes)} of this song</Chip>
          </Chips>
          <Quip>{top.plays >= 50 ? 'No judgement. Okay, maybe a little.' : 'A classic in the making.'}</Quip>
        </>
      )
    })
  }

  if (rest.length) {
    chapters.push({
      title: 'On repeat',
      floaters: true,
      accent: '251 146 60',
      needle: total * 0.5,
      song: rest[0].track,
      cover: rest[0].track.artworkUrl,
      label: <CoverLabel src={rest[0].track.artworkUrl} />,
      content: (
        <div className="w-full max-w-[540px]">
          <Rise>
            <Headline>Also on repeat</Headline>
          </Rise>
          <Rise delay={0.15}>
            <p className="mt-3 text-[16px] text-white/65">Your next {Math.min(5, rest.length)} most played songs, counted down.</p>
          </Rise>
        </div>
      ),
      songList: { start: 2, items: rest.slice(0, 5).map((t) => ({ track: t.track, plays: t.plays })) }
    })
  }

  if (recap.topArtists.length >= 3) {
    chapters.push({
      title: 'Guess who',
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
        round: true,
        // Answered, the music switches to your #1 artist: another of their songs if your #1 song is theirs.
        plays: (() => {
          // Their own most played songs, from all year (they may have none in your top songs).
          const theirs = recap.topArtists[0].songs ?? []
          return theirs.find((t) => t.id !== top?.track.id) ?? theirs[0]
        })()
      },
      content: null
    })
    chapters.push({
      title: 'Your crew',
      accent: '217 119 6',
      needle: total * 0.58,
      layout: 'stage',
      label: null,
      content: <CrateDigging artists={recap.topArtists} />
    })
  }

  if (headliner) {
    chapters.push({
      title: 'Main character',
      floaters: true,
      accent: '56 189 248',
      needle: total * 0.62,
      cover: headliner.artworkUrl,
      burst: true,
      label: <CoverLabel src={headliner.artworkUrl} />,
      ring: `YOUR #1 ARTIST · ${headliner.name.toUpperCase()} · `,
      content: (
        <div className="w-full">
          <Rise>
            <Kicker>Your {year} lineup</Kicker>
          </Rise>
          <div className="mt-6">
            <LineupPoster artists={recap.topArtists} />
          </div>
          <Chips delay={1}>
            <Chip tone="gold">{durationText(headliner.minutes)} with {headliner.name}</Chip>
          </Chips>
          <Quip delay={1.4}>{headliner.name} should probably start paying rent.</Quip>
        </div>
      )
    })
  }

  chapters.push({
    title: 'Your vibe',
    accent: '163 230 53',
    song: fresh(),
    needle: total * 0.72,
    label: <PrintedLabel top="Top genre" big={genres === null ? '…' : (genres[0] ?? 'Your own')} colors={['#ecfccb', '#a3e635']} />,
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
        // Mostly X, said plainly; then every genre as a sticker slapped on, and the songs behind the top one.
        <div className="max-w-[540px]">
          <Rise>
            <Kicker>Your sound</Kicker>
          </Rise>
          <Rise delay={0.1} className="mt-3">
            <Headline>
              Mostly <span className="text-lime-300 lowercase">{genres[0]}</span>
            </Headline>
          </Rise>
          <Rise delay={0.3}>
            <p className="mt-3 text-[16px] text-white/65">Going by the artists you played the most.</p>
          </Rise>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            {genres.slice(0, 5).map((genre, i) => (
              <GenreSticker key={genre} genre={genre} rank={i} delay={0.6 + i * 0.18} />
            ))}
          </div>
          {(genreSongs[genres[0]] ?? []).length > 0 && (
            <>
              <Rise delay={0.8 + Math.min(5, genres.length) * 0.18}>
                <p className="mt-8 text-[11px] font-bold tracking-[0.3em] text-white/50 uppercase">Your {genres[0]} songs</p>
              </Rise>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {(genreSongs[genres[0]] ?? []).slice(0, 3).map((song, k) => (
                  <GenreSong key={song.id} song={song} delay={1 + Math.min(5, genres.length) * 0.18 + k * 0.1} />
                ))}
              </div>
            </>
          )}
          <Quip delay={2.4}>{rangeLine(genres)}</Quip>
        </div>
      )
  })

  if (recap.months.filter((m) => m > 0).length >= 2) {
    chapters.push({
      title: 'Month by month',
      accent: '96 165 250',
      needle: total * 0.77,
      layout: 'stage',
      label: null,
      content: <MonthEqualizer months={recap.months} year={year} />
    })
  }

  if (vibe && recap.peakHour !== null) {
    chapters.push({
      title: vibe.title,
      accent: recap.peakHour >= 17 || recap.peakHour < 5 ? '129 140 248' : '251 191 36',
      needle: total * 0.82,
      label: <PrintedLabel top="Peak hour" big={hourLabel(recap.peakHour)} colors={['#e0e7ff', '#818cf8']} />,
      content: (
        <div className="w-full max-w-[540px]">
          <Rise>
            <Headline>{vibe.title}</Headline>
          </Rise>
          <Chips delay={0.4}>
            <Chip tone="gold">you listened most around {hourLabel(recap.peakHour)}</Chip>
          </Chips>
          <Rise delay={0.3} className="mt-8">
            <HourBars hours={recap.hours} peak={recap.peakHour} />
          </Rise>
          <Quip delay={1.6}>{vibe.line}</Quip>
        </div>
      )
    })
  }

  if (recap.biggestDay) {
    const date = new Date(year, 0, 1 + biggest)
    chapters.push({
      title: 'That one day',
      accent: '244 244 245',
      song: fresh(),
      needle: biggest + 0.5,
      highlight: biggest,
      label: (
        <PrintedLabel top="Biggest day" big={date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} colors={['#fafafa', '#a1a1aa']} />
      ),
      content: (
        <>
          <Rise>
            <Kicker>Your biggest day</Kicker>
          </Rise>
          <Rise delay={0.2}>
            <Headline className="mt-4 first-letter:uppercase">
              {date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
            </Headline>
          </Rise>
          <Chips>
            <Chip tone="gold">{durationText(recap.biggestDay.minutes)} of music that day</Chip>
            {recap.longestStreak > 1 && <Chip>{number(recap.longestStreak)} days in a row with music</Chip>}
          </Chips>
          <Quip>What happened that day? We won't ask.</Quip>
        </>
      )
    })
  }

  if (recap.topStations.length) {
    const [station] = recap.topStations
    chapters.push({
      title: 'Tuned in',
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
            <Chip tone="gold">{durationText(recap.radioMinutes)} of live radio</Chip>
          </Chips>
          <Quip>Old school. Respect.</Quip>
        </>
      )
    })
  }

  chapters.push({
    title: 'That’s a wrap',
    accent: '250 204 21',
    // The record ends where your year peaked: your #1.
    song: top?.track,
    needle: null,
    final: true,
    burst: true,
    intro: 'spin-down',
    cover: headliner?.artworkUrl,
    label: null,
    content: null
  })

  return chapters.map((chapter, i) => ({ ...chapter, code: String(i + 1) }))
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
  const genreSongs = useRecapStore((s) => s.genreSongs)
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
  /** Songs you tapped to hear, by chapter. */
  const [previews, setPreviews] = useState<Record<string, UnifiedTrack>>({})
  const [scratched, setScratched] = useState(false)
  /** Room the Now spinning card takes in the stage's bottom right corner. */
  const [card, setCard] = useState({ width: 0, height: 0 })
  /** Text beside the record ends above the card; full-stage chapters and the sleeve keep left of it. */
  const clearBelow = card.height ? card.height + 28 : 0
  const clearRight = card.width ? card.width + 56 : 0

  const chapters = useMemo(
    () => (recap ? buildChapters(recap, genres, genreSongs, previousYear) : []),
    [recap, genres, genreSongs, previousYear]
  )
  const chapter = chapters[Math.min(index, chapters.length - 1)]
  const picked = chapter ? (answers[chapter.code] ?? null) : null
  /**
   * The chapter whose intro film has finished. Cleared on every move, so arriving at a
   * chapter with an intro shows the film from the very first frame (and its song waits).
   */
  const [introDone, setIntroDone] = useState<string | null>(null)
  const inIntro = !!chapter?.intro && introDone !== chapter.code
  // A quiz waits for your answer; a song you tapped keeps the chapter open while you listen.
  const waiting = (!!chapter?.quiz && picked === null) || inIntro || (!!chapter && !!previews[chapter.code])

  useEffect(() => {
    if (!chapter?.intro) return
    if (chapter.intro === 'spin-down') playSpinDown(INTRO_MS['spin-down'] / 1000)
    const code = chapter.code
    const timer = window.setTimeout(() => setIntroDone(code), INTRO_MS[chapter.intro])
    return () => window.clearTimeout(timer)
  }, [chapter?.code, chapter?.intro, index])

  /** Moves to another chapter (its intro, if any, plays again). */
  const go = (to: (i: number) => number): void => {
    const target = to(index)
    // Staying put (next on the last chapter) mustn't restart an intro that already ran.
    if (target === index) return
    setIntroDone(null)
    // Moving on resumes: the summary has no play button to undo a pause with.
    setLifted(false)
    setIndex(target)
  }

  // The soundtrack is a mix of your top songs that plays on by itself, each song in full.
  // It switches only at a few moments, and stays switched afterwards: the answer to a game
  // (your #1 song, a song by your #1 artist) once you've answered, and your #1 landing at
  // the end of the tunnel.
  const mix = useMemo(() => recap?.topTracks.map((t) => t.track) ?? [], [recap])
  // A chapter's song starts once you're on it and its intro (the tunnel, the wind-down) is over.
  const reached = (i: number): boolean => i < index || (i === index && !inIntro)
  const switches = chapters.flatMap((c, i) => {
    if (c.dropsTopSong && mix[0]) return [{ at: i, song: mix[0], ready: reached(i) }]
    if (c.quiz?.plays) return [{ at: i, song: c.quiz.plays, ready: i <= index && !!answers[c.code] }]
    const own = c.song ? [{ at: i, song: c.song, ready: reached(i) }] : []
    // A song you tapped here wins over the chapter's own.
    const tapped = previews[c.code] ? [{ at: i, song: previews[c.code], ready: i <= index }] : []
    return [...own, ...tapped]
  })
  const ready = switches.filter((s) => s.at <= index && s.ready)
  const latest = ready.at(-1)
  const sound = !recap || !chapter ? undefined : (latest?.song ?? mix[1] ?? mix[0])
  const topPlayed = ready.some((s) => s.song.id === mix[0]?.id)
  useRecapSoundtrack({
    sound,
    // Your #1 stays out of the mix until it has been played on purpose, so the quiz isn't given away.
    then: topPlayed ? mix : mix.filter((t) => t.id !== mix[0]?.id),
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

  const next = (): void => go((i) => Math.min(i + 1, chapters.length - 1))
  const previous = (): void => go((i) => Math.max(i - 1, 0))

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

  const nowPlayingCover = usePlayerStore((s) => s.current?.artworkUrl)
  const playingId = usePlayerStore((s) => s.current?.id ?? null)
  const palette = usePalette(chapter?.cover ?? nowPlayingCover, chapter?.accent ?? '168 85 247')
  const tunnelCovers = useMemo(() => {
    if (!recap) return []
    const seen = new Set<string>([recap.topTracks[0]?.track.artworkUrl ?? ''])
    return [...recap.topTracks.slice(1).map((t) => t.track.artworkUrl), ...recap.topArtists.map((a) => a.artworkUrl)]
      .filter((src): src is string => !!src && !seen.has(src) && (seen.add(src), true))
      .slice(0, 16)
  }, [recap])

  const stageMode = !recap || !chapter
    ? 'status'
    : inIntro && chapter.intro
      ? `intro-${chapter.intro}`
      : chapter.final
        ? 'sleeve'
        : chapter.layout === 'stage'
          ? 'stage'
          : 'record'

  const size = Math.max(260, Math.min(stage.height * 0.82, stage.width * 0.42))
  const total = recap?.days.length ?? 365
  const needleAt = !chapter || lifted || !dropped || chapter.needle === null ? null : grooveRadius(chapter.needle, total)

  return (
    <motion.section
      aria-label={`Your ${year ?? ''} Recap`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.4 }}
      className="absolute inset-0 isolate z-[25] flex flex-col overflow-hidden bg-[#0b0a0c] text-white"
    >
      {/* Light in the colours of the music, dust drifting in the spotlight, and a film of grain over everything. */}
      <Aurora colors={palette} intensity={chapter?.final ? 0.42 : 0.32} />
      {chapter && !chapter.final && !inIntro && <SpotlightDust beamX={chapter.layout === 'stage' ? 0.9 : 0.27} />}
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
        <span className="text-[11px] font-bold tracking-[0.3em] text-white/60 uppercase">SpotiTube Recap · {year}</span>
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
            {lifted ? 'Play' : 'Pause'}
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
        {/* Each kind of screen (record, full stage, tunnel, wind-down, sleeve) dissolves into the next. */}
        <AnimatePresence mode="wait">
        <motion.div
          key={stageMode}
          className="relative h-full"
          initial={{ opacity: 0, scale: 0.97, filter: 'blur(10px)' }}
          animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          exit={{ opacity: 0, scale: 1.03, filter: 'blur(10px)' }}
          transition={{ duration: 0.55, ease: EASE }}
        >
        {!recap || !chapter ? (
          <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
            {status === 'loading' ? (
              <>
                <Disc3 size={34} className="animate-spin text-white/70" />
                <p className="text-[14px] text-white/60">Making your Recap…</p>
              </>
            ) : (
              <p className="max-w-[420px] text-[15px] text-white/70">
                {status === 'empty'
                  ? `Not much listening in ${year} yet. Play some music and come back for your Recap.`
                  : "Couldn't load your Recap."}
              </p>
            )}
          </div>
        ) : inIntro && chapter.intro === 'tunnel' ? (
          <CoverTunnel key={chapter.code} covers={tunnelCovers} final={recap.topTracks[0]?.track.artworkUrl} durationMs={INTRO_MS.tunnel} />
        ) : inIntro && chapter.intro === 'spin-down' ? (
          <div key="spin-down" className="flex h-full flex-col items-center justify-center gap-8">
            {/* Starts at the record's own speed and coasts to a stop, like a platter with the motor off. */}
            <motion.div
              initial={{ rotate: 0, scale: 1 }}
              animate={{ rotate: 300, scale: 0.94 }}
              transition={{ rotate: { duration: INTRO_MS['spin-down'] / 1000, ease: [0.33, 0.66, 0.6, 1] }, scale: { duration: 2, ease: 'easeInOut' } }}
            >
              <VinylRecord
                size={Math.min(stage.height * 0.55, 440)}
                days={recap.days}
                spinning={false}
                label={<PrintedLabel top="SpotiTube" big={String(recap.year)} colors={['#fde68a', '#f59e0b']} />}
              />
            </motion.div>
            <p className="font-cozy text-[clamp(30px,3.4vw,54px)] font-semibold italic">
              <RisingLetters text={`That was your ${recap.year}.`} delay={0.5} stagger={0.045} />
            </p>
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
          <div className="relative grid h-full grid-cols-[auto_minmax(0,1fr)] items-center gap-[5vw] px-[5vw]">
            <AnimatePresence>
              {chapter.floaters && <FloatingCovers key="floaters" covers={tunnelCovers} />}
            </AnimatePresence>
            <motion.div
              initial={{ x: -160, opacity: 0, rotate: -50 }}
              animate={{ x: 0, opacity: 1, rotate: 0 }}
              transition={{ duration: 1.3, ease: EASE }}
              className="relative"
              style={{ width: size, height: size }}
            >
              {/* The record breathes light in the music's colours while it plays. */}
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-[7%] rounded-full blur-3xl"
                style={{ backgroundColor: `rgb(${palette[0]} / 0.45)`, transition: 'background-color 1.5s ease' }}
                animate={lifted ? { opacity: 0.15, scale: 0.95 } : { opacity: [0.35, 0.7, 0.35], scale: [0.97, 1.04, 0.97] }}
                transition={lifted ? { duration: 0.6 } : { duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
              />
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
                    ↻ Grab the record and spin it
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
                  {chapter.songList && (
                    <div className="mt-5 max-w-[540px]">
                      <SongPicker
                        items={chapter.songList.items}
                        start={chapter.songList.start}
                        playingId={playingId}
                        onPlay={(track) => setPreviews((p) => ({ ...p, [chapter.code]: track }))}
                      />
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        )}
        </motion.div>
        </AnimatePresence>
        {recap && chapter?.burst && !inIntro && <Burst key={`burst-${chapter.code}`} pieces={chapter.final ? 70 : 50} />}
        {recap && chapter && <NowSpinning onSize={setCard} />}
      </div>

      {chapter && (
        <footer className="relative z-10 flex items-center justify-center gap-1 overflow-x-auto border-t border-white/8 px-8 py-3.5">
              {chapters.map((c, i) => {
                const active = i === index
                return (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => go(() => i)}
                    aria-current={active ? 'step' : undefined}
                    aria-label={`${c.code} ${c.title}`}
                    title={c.title}
                    className={cx(
                      'relative overflow-hidden rounded-full px-2.5 py-1 text-[11.5px] font-semibold whitespace-nowrap transition',
                      active ? 'bg-white/14 text-white' : i < index ? 'text-white/55 hover:text-white' : 'text-white/35 hover:text-white/80'
                    )}
                  >
                    {/* Only the chapter you're on is spelled out; the rest are their numbers. */}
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
        </footer>
      )}
    </motion.section>
  )
}
