import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import type { UnifiedTrack } from '@core/types'
import { grooveRadius } from './VinylRecord'
import { Sleeve } from './Sleeve'
import { useRecapSoundtrack } from './useRecapSoundtrack'
import { Burst, EASE } from './parts'
import { Aurora, CoverTunnel, SpotlightDust, usePalette } from './effects'
import { playSpinDown } from './vinylSounds'
import { INTRO_MS, buildChapters } from './buildChapters'
import { NowSpinning } from './NowSpinning'
import { ChapterNav, RecapHeader } from './controls'
import { RecordChapter, SpinDownIntro, StageChapter, StatusScreen } from './stages'
import { useRecapStore } from '@/store/useRecapStore'
import { usePlayerStore } from '@/store/usePlayerStore'
import { t } from '@/i18n'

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
    if (c.dropsTopSong && mix[0]) return [{ at: i, song: mix[0], ready: reached(i), then: undefined as UnifiedTrack[] | undefined }]
    if (c.quiz?.plays) return [{ at: i, song: c.quiz.plays, ready: i <= index && !!answers[c.code], then: undefined as UnifiedTrack[] | undefined }]
    const own = c.song ? [{ at: i, song: c.song, ready: reached(i), then: c.nextSongs }] : []
    // A song you tapped here wins over the chapter's own.
    const tapped = previews[c.code] ? [{ at: i, song: previews[c.code], ready: i <= index, then: undefined as UnifiedTrack[] | undefined }] : []
    return [...own, ...tapped]
  })
  const ready = switches.filter((s) => s.at <= index && s.ready)
  const latest = ready.at(-1)
  const sound = !recap || !chapter ? undefined : (latest?.song ?? mix[1] ?? mix[0])
  const topPlayed = ready.some((s) => s.song.id === mix[0]?.id)
  const baseThen = topPlayed ? mix : mix.filter((t) => t.id !== mix[0]?.id)
  const then = latest?.then?.length
    ? [...latest.then, ...baseThen.filter((t) => !latest.then!.some((nextTrack) => nextTrack.id === t.id))]
    : baseThen
  useRecapSoundtrack({
    sound,
    // Your #1 stays out of the mix until it has been played on purpose, so the quiz isn't given away.
    then,
    lifted: lifted || !dropped,
    enabled: soundOn && !!recap,
    label: t('Your {year} Recap', { year: year ?? '' })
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
      aria-label={t('Your {year} Recap', { year: year ?? '' })}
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

      <RecapHeader
        year={year}
        chapter={chapter}
        soundOn={soundOn}
        toggleSound={toggleSound}
        lifted={lifted}
        setLifted={setLifted}
        close={close}
      />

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
          <StatusScreen status={status} year={year} />
        ) : inIntro && chapter.intro === 'tunnel' ? (
          <CoverTunnel key={chapter.code} covers={tunnelCovers} final={recap.topTracks[0]?.track.artworkUrl} durationMs={INTRO_MS.tunnel} />
        ) : inIntro && chapter.intro === 'spin-down' ? (
          <SpinDownIntro key="spin-down" recap={recap} stage={stage} />
        ) : chapter.final ? (
          // The sleeve keeps left of the Now spinning card.
          <div className="h-full" style={{ paddingRight: clearRight }}>
            <Sleeve recap={recap} genres={genres} size={Math.max(240, Math.min(stage.height * 0.72, (stage.width - clearRight - 60) / 2.55, 430))} />
          </div>
        ) : chapter.layout === 'stage' ? (
          <StageChapter
            recap={recap}
            chapter={chapter}
            lifted={lifted}
            waiting={waiting}
            picked={picked}
            setAnswers={setAnswers}
            next={next}
            clearRight={clearRight}
          />
        ) : (
          <RecordChapter
            recap={recap}
            chapter={chapter}
            size={size}
            palette={palette}
            lifted={lifted}
            needleAt={needleAt}
            scratched={scratched}
            setScratched={setScratched}
            tunnelCovers={tunnelCovers}
            playingId={playingId}
            setPreviews={setPreviews}
            next={next}
            clearBelow={clearBelow}
          />
        )}
        </motion.div>
        </AnimatePresence>
        {recap && chapter?.burst && !inIntro && <Burst key={`burst-${chapter.code}`} pieces={chapter.final ? 70 : 50} />}
        {recap && chapter && <NowSpinning onSize={setCard} />}
      </div>

      {chapter && <ChapterNav chapters={chapters} index={index} lifted={lifted} waiting={waiting} go={go} next={next} />}
    </motion.section>
  )
}
