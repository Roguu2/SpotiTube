import type { Dispatch, SetStateAction } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Disc3 } from 'lucide-react'
import type { Recap } from '@core/ipc'
import type { UnifiedTrack } from '@core/types'
import { Tonearm, VinylRecord } from './VinylRecord'
import { PickOne, SongPicker } from './chapters'
import { EASE, Rise } from './parts'
import { FloatingCovers, RisingLetters } from './effects'
import { PrintedLabel } from './liner'
import { CHAPTER_MS, INTRO_MS, type Chapter } from './buildChapters'
import { useRecapStore } from '@/store/useRecapStore'
import { t } from '@/i18n'

type RecapStatus = ReturnType<typeof useRecapStore.getState>['status']

/** Before there's a Recap to show: making it, or why there isn't one. */
export function StatusScreen({ status, year }: { status: RecapStatus; year: number | null }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
      {status === 'loading' ? (
        <>
          <Disc3 size={34} className="animate-spin text-white/70" />
          <p className="text-[14px] text-white/60">{t('Making your Recap…')}</p>
        </>
      ) : (
        <p className="max-w-[420px] text-[15px] text-white/70">
          {status === 'empty'
            ? t('Not much listening in {year} yet. Play some music and come back for your Recap.', { year: year ?? '' })
            : t("Couldn't load your Recap.")}
        </p>
      )}
    </div>
  )
}

/** The record winding down before the sleeve. */
export function SpinDownIntro({ recap, stage }: { recap: Recap; stage: { width: number; height: number } }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-8">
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
        <RisingLetters text={t('That was your {year}.', { year: recap.year })} delay={0.5} stagger={0.045} />
      </p>
    </div>
  )
}

/** A chapter that takes the whole stage (games, crates, charts); the record spins small in the corner. */
export function StageChapter({
  recap,
  chapter,
  lifted,
  waiting,
  picked,
  setAnswers,
  next,
  clearRight
}: {
  recap: Recap
  chapter: Chapter
  lifted: boolean
  waiting: boolean
  picked: string | null
  setAnswers: Dispatch<SetStateAction<Record<string, string>>>
  next: () => void
  clearRight: number
}) {
  return (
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
  )
}

/** A chapter beside the spinning record: the label, the tonearm and the liner notes. */
export function RecordChapter({
  recap,
  chapter,
  size,
  palette,
  lifted,
  needleAt,
  scratched,
  setScratched,
  tunnelCovers,
  playingId,
  setPreviews,
  next,
  clearBelow
}: {
  recap: Recap
  chapter: Chapter
  size: number
  palette: string[]
  lifted: boolean
  needleAt: number | null
  scratched: boolean
  setScratched: Dispatch<SetStateAction<boolean>>
  tunnelCovers: string[]
  playingId: string | null
  setPreviews: Dispatch<SetStateAction<Record<string, UnifiedTrack>>>
  next: () => void
  clearBelow: number
}) {
  return (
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
              ↻ {t('Grab the record and spin it')}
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
  )
}
