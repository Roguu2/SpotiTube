import type { Dispatch, SetStateAction } from 'react'
import { Disc3, Pause, Play, Volume2, VolumeX, X } from 'lucide-react'
import { CHAPTER_MS, type Chapter } from './buildChapters'
import { cx } from '@/lib/format'
import { t } from '@/i18n'

/** The bar along the top: the year, the soundtrack switch, pause and close. */
export function RecapHeader({
  year,
  chapter,
  soundOn,
  toggleSound,
  lifted,
  setLifted,
  close
}: {
  year: number | null
  chapter: Chapter | undefined
  soundOn: boolean
  toggleSound: () => void
  lifted: boolean
  setLifted: Dispatch<SetStateAction<boolean>>
  close: () => void
}) {
  return (
    <header className="relative z-10 flex items-center gap-3 px-8 pt-5">
      <Disc3 size={18} className="text-white/60" />
      <span className="text-[11px] font-bold tracking-[0.3em] text-white/60 uppercase">{t('SpotiTube Recap · {year}', { year: year ?? '' })}</span>
      <div className="flex-1" />
      <button
        type="button"
        onClick={toggleSound}
        aria-pressed={soundOn}
        title={soundOn ? t('Your songs play as you go through your year') : t('Play your songs as you go through your year')}
        className="flex items-center gap-2 rounded-full px-3 py-1.5 text-[12px] font-semibold text-white/70 transition hover:bg-white/10 hover:text-white"
      >
        {soundOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
        {soundOn ? t('Soundtrack on') : t('Soundtrack off')}
      </button>
      {chapter && !chapter.final && (
        <button
          type="button"
          onClick={() => setLifted((l) => !l)}
          className="flex items-center gap-2 rounded-full px-3 py-1.5 text-[12px] font-semibold text-white/70 transition hover:bg-white/10 hover:text-white"
        >
          {lifted ? <Play size={14} /> : <Pause size={14} />}
          {lifted ? t('Play') : t('Pause')}
        </button>
      )}
      <button
        type="button"
        aria-label={t('Close Recap (Esc)')}
        onClick={close}
        className="rounded-full p-1.5 text-white/70 transition hover:bg-white/10 hover:text-white"
      >
        <X size={20} />
      </button>
    </header>
  )
}

/** The chapters along the bottom; the one you're on fills up and moves on by itself. */
export function ChapterNav({
  chapters,
  index,
  lifted,
  waiting,
  go,
  next
}: {
  chapters: Chapter[]
  index: number
  lifted: boolean
  waiting: boolean
  go: (to: (i: number) => number) => void
  next: () => void
}) {
  return (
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
  )
}
