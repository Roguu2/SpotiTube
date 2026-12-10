import { useEffect, useRef, useState, type WheelEvent } from 'react'
import {
  ListMusic,
  LoaderCircle,
  MicVocal,
  PictureInPicture2,
  Sofa,
  Pause,
  Pin,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX
} from 'lucide-react'
import { Artwork } from '@/components/ui/Artwork'
import { IconButton } from '@/components/ui/IconButton'
import { Slider } from '@/components/ui/Slider'
import { AddToHybridMenu } from '@/components/library/AddToHybridMenu'
import { ArtistLinks } from '@/components/library/CatalogLinks'
import { LikeButton } from '@/components/ui/LikeButton'
import { LiveDot } from '@/components/ui/LiveDot'
import { SeekBar } from './SeekBar'
import { SleepTimerButton } from './SleepTimerButton'
import { usePlayerStore } from '@/store/usePlayerStore'
import { useAudioEngineStore } from '@/store/useAudioEngineStore'
import { useSettingsStore } from '@/store/useSettingsStore'
import { useRadioStore } from '@/store/useRadioStore'
import { isRadio } from '@/lib/radio'
import { t } from '@/i18n'

export function PlayerBar() {
  return (
    <footer
      aria-label={t('Player')}
      className="glass relative z-10 grid h-[88px] shrink-0 grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_minmax(0,1fr)] items-center gap-6 border-t border-white/6 px-4"
    >
      <NowPlaying />
      <Transport />
      <RightControls />
    </footer>
  )
}

function NowPlaying() {
  const current = usePlayerStore((s) => s.current)
  const source = usePlayerStore((s) => s.source)
  const status = usePlayerStore((s) => s.status)
  const error = usePlayerStore((s) => s.error)
  const retryPlay = usePlayerStore((s) => s.play)
  const openQueue = useSettingsStore((s) => s.toggleQueue)
  const toggleNowPlaying = useSettingsStore((s) => s.toggleNowPlaying)
  const liveTitle = useRadioStore((s) => (current ? s.liveTitles[current.id] : undefined))

  if (!current) {
    return <div className="text-[13px] text-zinc-600">{t('Pick a track to start listening.')}</div>
  }

  const radio = isRadio(current)
  const showSource = !radio && (source?.mode === 'embed' || (current.source !== 'ytmusic' && source?.mode === 'stream'))
  const sourceLabel = source?.mode === 'embed' ? t('YouTube player') : t('via YT Music')

  return (
    // Keyed by track, so a new song eases in instead of snapping.
    <div key={current.id} className="st-track-in flex min-w-0 items-center gap-3">
      <button
        type="button"
        aria-label={t('Open Now playing')}
        title={t('Now playing & lyrics')}
        onClick={() => toggleNowPlaying()}
        className="group relative shrink-0"
      >
        <Artwork src={current.artworkUrl} alt="" className="size-14 shadow-lg shadow-black/50" />
        <span className="absolute inset-0 flex items-center justify-center rounded-md bg-black/55 text-white opacity-0 transition-opacity group-hover:opacity-100">
          <MicVocal size={18} />
        </span>
      </button>
      <div className="min-w-0">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[14px] font-semibold text-zinc-100">{current.title}</span>
          <LikeButton track={current} className="size-6" />
          {!radio && <AddToHybridMenu tracks={[current]} className="size-6" />}
        </div>
        <ArtistLinks artists={current.artists} className="block text-[12.5px] text-zinc-400" />
        <div className="mt-1 flex min-w-0 items-center gap-1.5">
          {status === 'error' ? (
            <button
              type="button"
              onClick={() => void retryPlay()}
              title={error ? `${error} — ${t('Click to retry')}` : t('Click to retry')}
              className="truncate text-[11px] text-red-400 underline decoration-red-400/50 underline-offset-2 transition hover:text-red-300"
            >
              {t('Playback failed · Retry')}
            </button>
          ) : radio ? (
            <span className="flex min-w-0 items-center gap-1.5 text-[11px]" title={liveTitle || undefined}>
              <LiveDot />
              <span className="truncate text-zinc-400">{liveTitle || t('Live radio')}</span>
            </span>
          ) : source?.mode === 'synthetic' ? (
            <span className="truncate text-[11px] text-amber-300/90">{t('Synth preview')}</span>
          ) : showSource ? (
            <button
              type="button"
              onClick={() => openQueue(true)}
              title={t('Audio from: {title} — click to choose another version', { title: source?.candidate?.title ?? '' })}
              className="flex min-w-0 items-center gap-1 truncate text-[11px] text-zinc-500 hover:text-zinc-300"
            >
              {source?.isOverride && <Pin size={10} className="shrink-0 text-amber-300" />}
              <span className="truncate">{sourceLabel}</span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}

export function Transport() {
  const current = usePlayerStore((s) => s.current)
  const status = usePlayerStore((s) => s.status)
  const shuffle = usePlayerStore((s) => s.shuffle)
  const repeat = usePlayerStore((s) => s.repeat)
  const togglePlay = usePlayerStore((s) => s.togglePlay)
  const next = usePlayerStore((s) => s.next)
  const previous = usePlayerStore((s) => s.previous)
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle)
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat)
  const isPlaying = useAudioEngineStore((s) => s.transport.isPlaying)
  const isBuffering = useAudioEngineStore((s) => s.transport.isBuffering)

  const busy = status === 'resolving' || (isBuffering && status !== 'error')
  const disabled = !current

  return (
    <div className="flex min-w-0 flex-col items-center gap-1.5">
      <div className="flex items-center gap-2">
        <IconButton label={t('{label} ({shortcut})', { label: shuffle ? t('Shuffle on') : t('Shuffle off'), shortcut: 'S' })} active={shuffle} size="sm" onClick={toggleShuffle} disabled={disabled}>
          <Shuffle size={16} />
        </IconButton>
        <IconButton label={t('{label} ({shortcut})', { label: t('Previous'), shortcut: 'Ctrl+←' })} onClick={() => void previous()} disabled={disabled}>
          <SkipBack size={18} fill="currentColor" />
        </IconButton>
        <button
          type="button"
          aria-label={isPlaying ? t('Pause') : t('Play')}
          title={t('{label} ({shortcut})', { label: isPlaying ? t('Pause') : t('Play'), shortcut: 'Space' })}
          disabled={disabled}
          onClick={() => void togglePlay()}
          className="flex size-10 items-center justify-center rounded-full bg-zinc-100 text-zinc-950 shadow-lg shadow-black/40 transition hover:scale-105 hover:bg-white disabled:opacity-40 disabled:hover:scale-100"
        >
          {busy && !isPlaying ? (
            <LoaderCircle size={18} className="animate-spin" />
          ) : isPlaying ? (
            <Pause size={18} fill="currentColor" />
          ) : (
            <Play size={18} fill="currentColor" className="translate-x-px" />
          )}
        </button>
        <IconButton label={t('{label} ({shortcut})', { label: t('Next'), shortcut: 'Ctrl+→' })} onClick={() => void next()} disabled={disabled}>
          <SkipForward size={18} fill="currentColor" />
        </IconButton>
        <IconButton
          label={t('{label} ({shortcut})', {
            label: repeat === 'off' ? t('Repeat off') : repeat === 'all' ? t('Repeat all') : t('Repeat one'),
            shortcut: 'R'
          })}
          active={repeat !== 'off'}
          size="sm"
          onClick={cycleRepeat}
          disabled={disabled}
        >
          {repeat === 'one' ? <Repeat1 size={16} /> : <Repeat size={16} />}
        </IconButton>
      </div>
      <SeekBar disabled={disabled} />
    </div>
  )
}

function RightControls() {
  const queueOpen = useSettingsStore((s) => s.queueOpen)
  const toggleQueue = useSettingsStore((s) => s.toggleQueue)
  const upcoming = usePlayerStore((s) => (s.current ? s.order.length - s.position - 1 : 0))
  const hasTrack = usePlayerStore((s) => s.current !== null)
  const nowPlayingOpen = useSettingsStore((s) => s.nowPlayingOpen)
  const toggleNowPlaying = useSettingsStore((s) => s.toggleNowPlaying)
  const setMiniMode = useSettingsStore((s) => s.setMiniMode)
  const setCozyMode = useSettingsStore((s) => s.setCozyMode)

  return (
    <div className="flex items-center justify-end gap-2">
      <IconButton
        label={t('{label} ({shortcut})', { label: nowPlayingOpen ? t('Close lyrics') : t('Lyrics & Now playing'), shortcut: 'Ctrl+L' })}
        active={nowPlayingOpen}
        disabled={!hasTrack}
        onClick={() => toggleNowPlaying()}
      >
        <MicVocal size={17} />
      </IconButton>
      <SleepTimerButton />

      <div className="relative">
        <IconButton label={t('{label} ({shortcut})', { label: t('Queue'), shortcut: 'Ctrl+E' })} active={queueOpen} onClick={() => toggleQueue()}>
          <ListMusic size={17} />
        </IconButton>
        {upcoming > 0 && !queueOpen && (
          <span className="pointer-events-none absolute -top-0.5 -right-0.5 min-w-4 rounded-full bg-zinc-200 px-1 text-center text-[9px] leading-4 font-bold text-zinc-900 tabular-nums">
            {upcoming > 99 ? '99+' : upcoming}
          </span>
        )}
      </div>

      <IconButton label={t('Cozy mode ({shortcut})', { shortcut: 'Ctrl+Shift+C' })} onClick={() => void setCozyMode(true)}>
        <Sofa size={17} />
      </IconButton>
      <IconButton label={t('Mini player ({shortcut})', { shortcut: 'Ctrl+Shift+M' })} onClick={() => void setMiniMode(true)}>
        <PictureInPicture2 size={17} />
      </IconButton>

      <VolumeControl />
    </div>
  )
}

/** Mute button and volume slider; the slider stretches to `sliderClassName`. */
export function VolumeControl({ sliderClassName = 'w-24' }: { sliderClassName?: string }) {
  const volume = useAudioEngineStore((s) => s.volume)
  const muted = useAudioEngineStore((s) => s.muted)
  const hydrated = useAudioEngineStore((s) => s.hydrated)
  const setVolume = useAudioEngineStore((s) => s.setVolume)
  const toggleMute = useAudioEngineStore((s) => s.toggleMute)

  const VolumeIcon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2
  const level = Math.round((muted ? 0 : volume) * 100)

  // The mouse wheel over the control nudges the volume by 5 %, with a brief readout above it.
  const [readout, setReadout] = useState(0)
  const hideTimer = useRef<number | null>(null)
  useEffect(() => () => void (hideTimer.current !== null && window.clearTimeout(hideTimer.current)), [])
  const onWheel = (event: WheelEvent<HTMLDivElement>): void => {
    if (!hydrated || event.deltaY === 0) return
    const base = muted ? 0 : volume
    setVolume(Math.min(1, Math.max(0, Math.round((base + (event.deltaY < 0 ? 0.05 : -0.05)) * 100) / 100)))
    setReadout((n) => n + 1)
    if (hideTimer.current !== null) window.clearTimeout(hideTimer.current)
    hideTimer.current = window.setTimeout(() => setReadout(0), 900)
  }

  return (
    <div className="relative flex items-center gap-2" onWheel={onWheel}>
      {readout > 0 && (
        <span
          key={readout}
          aria-hidden="true"
          style={{ animation: 'st-pop 140ms ease-out both' }}
          className="pointer-events-none absolute -top-8 left-1/2 rounded-md bg-surface-raised px-2 py-0.5 text-[11px] font-semibold text-zinc-200 tabular-nums shadow-lg ring-1 ring-white/10"
        >
          {level}%
        </span>
      )}
      <IconButton label={t('{label} ({shortcut})', { label: muted ? t('Unmute') : t('Mute'), shortcut: 'M' })} onClick={toggleMute} disabled={!hydrated}>
        <VolumeIcon size={17} />
      </IconButton>
      <div className={sliderClassName}>
        <Slider
          label={t('Volume')}
          min={0}
          max={1}
          step={0.01}
          value={muted ? 0 : volume}
          onChange={setVolume}
          disabled={!hydrated}
          valueText={`${level}%`}
        />
      </div>
    </div>
  )
}
