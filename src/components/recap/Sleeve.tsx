import { useRef, useState, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Download, ListPlus, LoaderCircle, Play } from 'lucide-react'
import type { Recap } from '@core/ipc'
import { artistLine } from '@core/types'
import { VinylRecord } from './VinylRecord'
import { EASE, Rise, durationText, number, personality } from './parts'
import { usePlayerStore } from '@/store/usePlayerStore'
import { useLibraryStore } from '@/store/useLibraryStore'
import { toast } from '@/store/useToastStore'
import { cx } from '@/lib/format'
import { errorText } from '@/lib/util'
import { t, tn } from '@/i18n'

/** A barcode whose bars are your months: wider for the months you listened more. */
function Barcode({ months, catalog }: { months: number[]; catalog: string }) {
  const max = Math.max(1, ...months)
  const bars = months.flatMap((m, i) => [1 + Math.round((m / max) * 3), 1 + ((i * 7) % 3)])
  return (
    <div className="flex flex-col items-start">
      <div className="flex h-9 items-stretch gap-[1.5px]">
        {bars.map((w, i) => (
          <span key={i} className={i % 2 ? 'bg-transparent' : 'bg-zinc-900'} style={{ width: w * 1.5 }} />
        ))}
      </div>
      <span className="mt-1 font-mono text-[8px] tracking-[0.2em] text-zinc-600">{catalog}</span>
    </div>
  )
}

/**
 * The record's sleeve, made from your year: the front shows your headliner with
 * the record sliding out, the back is the liner notes with your top songs.
 * Saved together as one picture.
 */
export function Sleeve({ recap, genres, size }: { recap: Recap; genres: string[] | null; size: number }) {
  const artRef = useRef<HTMLDivElement>(null)
  const playQueue = usePlayerStore((s) => s.playQueue)
  const createHybrid = useLibraryStore((s) => s.createHybrid)
  const [saving, setSaving] = useState(false)

  const headliner = recap.topArtists[0]
  const vibe = recap.peakHour !== null ? personality(recap.peakHour) : null
  const tracks = recap.topTracks.map((t) => t.track)
  const catalog = `SPOTITUBE · ${recap.year}`
  // As many songs as the back has room for, so no line is cut off.
  const listed = recap.topTracks.slice(0, size >= 470 ? 10 : size >= 400 ? 8 : 6)

  const saveImage = async (): Promise<void> => {
    const rect = artRef.current?.getBoundingClientRect()
    if (!rect) return
    setSaving(true)
    try {
      const file = await window.electronAPI.stats.saveImage(
        { x: rect.left, y: rect.top, width: rect.width, height: rect.height },
        t('SpotiTube Recap {year}', { year: recap.year })
      )
      if (file) toast.success(t('Saved your Recap'))
    } catch (error) {
      toast.error(t("Couldn't save the picture: {error}", { error: errorText(error) }))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-7">
      <div ref={artRef} className="flex items-center gap-8 p-5">
        {/* Front cover, with the record peeking out to the right. */}
        <div className="relative" style={{ width: size * 1.42, height: size }}>
          <motion.div
            className="absolute top-[4%] left-0"
            initial={{ x: 0, rotate: 0 }}
            animate={{ x: size * 0.46, rotate: 160 }}
            transition={{ duration: 1.6, delay: 0.5, ease: EASE }}
          >
            <VinylRecord size={size * 0.92} days={recap.days} spinning={false} label={<div className="size-full bg-gradient-to-br from-amber-200 to-amber-500" />} />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: EASE }}
            className="absolute top-0 left-0 overflow-hidden rounded-[6px] shadow-[0_30px_70px_-20px_rgba(0,0,0,0.9)]"
            style={{ width: size, height: size }}
          >
            {headliner?.artworkUrl && <img src={headliner.artworkUrl} alt="" className="absolute inset-0 size-full scale-110 object-cover blur-[2px] saturate-150" />}
            <div className="absolute inset-0 bg-gradient-to-br from-fuchsia-700/80 via-purple-900/70 to-black/85 mix-blend-multiply" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30" />
            <div className="relative flex h-full flex-col justify-between p-[7%] text-white">
              <div className="flex items-start justify-between">
                <span className="text-[10px] font-black tracking-[0.3em] uppercase">{t('SpotiTube Recap')}</span>
              </div>
              <div>
                <p className="font-cozy leading-[0.85] font-bold tracking-tighter italic" style={{ fontSize: size * 0.3 }}>
                  {recap.year}
                </p>
                {vibe && <p className="mt-2 text-[11px] font-bold tracking-[0.25em] text-amber-200 uppercase">{vibe.title}</p>}
                {headliner && (
                  <p className="mt-3 truncate text-[13px] text-white/80">
                    feat. {recap.topArtists.slice(0, 3).map((a) => a.name).join(', ')}
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        </div>

        {/* Back cover: the liner notes. */}
        <motion.div
          initial={{ opacity: 0, rotateY: -70 }}
          animate={{ opacity: 1, rotateY: 0 }}
          transition={{ duration: 1.1, delay: 0.3, ease: EASE }}
          className="relative flex flex-col overflow-hidden rounded-[6px] bg-[#f1ebe0] p-[6%] text-zinc-900 shadow-[0_30px_70px_-20px_rgba(0,0,0,0.9)]"
          style={{ width: size, height: size, transformPerspective: 1200 }}
        >
          <div className="flex shrink-0 items-baseline justify-between gap-2 border-b border-zinc-900/20 pb-2">
            <span className="font-cozy text-[22px] font-bold italic">{recap.year}</span>
            <span className="text-right text-[9px] font-black tracking-[0.25em] whitespace-nowrap uppercase">{t('Your year in music')}</span>
          </div>
          <div className="mt-2.5 min-h-0 flex-1 space-y-2 overflow-hidden">
            <p className="mb-1 text-[9px] font-black tracking-[0.3em] text-zinc-500 uppercase">{t('Top songs')}</p>
            <ol className="space-y-px">
              {listed.map((t, i) => (
                <li key={t.track.id} className="flex items-baseline gap-2 text-[11px] leading-[1.45]">
                  <span className="w-4 shrink-0 font-mono text-[9px] text-zinc-500">{i + 1}</span>
                  <span className="min-w-0 truncate">
                    <b>{t.track.title}</b> <span className="text-zinc-600">{artistLine(t.track)}</span>
                  </span>
                  <span className="mb-[3px] min-w-3 flex-1 border-b border-dotted border-zinc-900/25" />
                  <span className="shrink-0 font-mono text-[10px] tabular-nums">{tn(t.plays, '{n} play', '{n} plays', { n: number(t.plays) })}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="mt-2 flex shrink-0 items-end justify-between gap-3 border-t border-zinc-900/20 pt-2.5">
            {/* Liner-note credits: every number with its label. */}
            <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-3 gap-y-1.5">
              <LinerStat label={t('Listened')}>{durationText(recap.minutes)}</LinerStat>
              <LinerStat label={t('Top genre')}>{genres?.[0] ?? '—'}</LinerStat>
              <LinerStat label={t('Songs')}>{number(recap.uniqueTracks)}</LinerStat>
              <LinerStat label={t('Artists')}>{number(recap.uniqueArtists)}</LinerStat>
            </dl>
            <Barcode months={recap.months} catalog={catalog} />
          </div>
        </motion.div>
      </div>

      {/* After the record has slid out, so a saved picture never catches it halfway. */}
      <Rise delay={2.2} className="flex items-center gap-3">
        <SleeveButton primary onClick={() => void playQueue(tracks, 0, { label: t('Your top songs {year}', { year: recap.year }) })} disabled={!tracks.length} icon={<Play size={16} fill="currentColor" />}>
          {t('Play your top songs')}
        </SleeveButton>
        <SleeveButton
          disabled={!tracks.length}
          onClick={() => void createHybrid(t('Your top songs {year}', { year: recap.year }), tracks).then((p) => p && toast.success(t('Saved “{name}”', { name: p.name })))}
          icon={<ListPlus size={16} />}
        >
          {t('Save as playlist')}
        </SleeveButton>
        <SleeveButton disabled={saving} onClick={() => void saveImage()} icon={saving ? <LoaderCircle size={16} className="animate-spin" /> : <Download size={16} />}>
          {t('Save as picture')}
        </SleeveButton>
      </Rise>
    </div>
  )
}

function SleeveButton({
  primary = false,
  disabled,
  onClick,
  icon,
  children
}: {
  primary?: boolean
  disabled?: boolean
  onClick: () => void
  icon: ReactNode
  children: ReactNode
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cx(
        'flex h-11 items-center gap-2.5 rounded-full px-5 text-[14px] font-bold transition hover:scale-[1.03] active:scale-95 disabled:opacity-40',
        primary ? 'bg-amber-300 text-black hover:bg-amber-200' : 'bg-white/10 text-white hover:bg-white/16'
      )}
    >
      {icon}
      {children}
    </button>
  )
}

function LinerStat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[8px] font-black tracking-[0.25em] text-zinc-500 uppercase">{label}</dt>
      <dd className="truncate text-[12px] leading-tight font-bold first-letter:uppercase">{children}</dd>
    </div>
  )
}
