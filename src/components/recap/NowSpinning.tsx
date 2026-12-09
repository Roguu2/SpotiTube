import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { artistLine } from '@core/types'
import { Artwork } from '@/components/ui/Artwork'
import { EASE } from './parts'
import { t } from '@/i18n'
import { usePlayerStore } from '@/store/usePlayerStore'
import { useAudioEngineStore } from '@/store/useAudioEngineStore'
import { useEmbedLayoutStore } from '@/store/useEmbedLayoutStore'

/** Width of the Now spinning card when it holds YouTube's player (16:9). */
const SPINNING_VIDEO_WIDTH = 300

/**
 * What plays now, in the corner of the stage. When YouTube's own player is the one
 * playing, the video sits in this card instead of floating over the Recap.
 */
export function NowSpinning({ onSize }: { onSize: (size: { width: number; height: number }) => void }) {
  const current = usePlayerStore((s) => s.current)
  const embed = useAudioEngineStore((s) => s.backend === 'embed')
  const setStageSlot = useEmbedLayoutStore((s) => s.setStageSlot)
  const card = useRef<HTMLDivElement>(null)
  const hasTrack = current !== null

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
  }, [hasTrack, onSize])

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
          <p className="text-[9.5px] font-bold tracking-[0.25em] text-white/45 uppercase">{t('Now playing')}</p>
          <p className="truncate text-[13px] font-semibold">{current.title}</p>
          <p className="truncate text-[12px] text-white/55">{artistLine(current)}</p>
        </div>
      </div>
    </motion.div>
  )
}
