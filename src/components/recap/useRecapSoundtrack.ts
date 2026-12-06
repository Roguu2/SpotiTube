import { useEffect, useRef } from 'react'
import type { PlaybackSession } from '@core/ipc'
import type { UnifiedTrack } from '@core/types'
import { usePlayerStore } from '@/store/usePlayerStore'
import { useAudioEngineStore } from '@/store/useAudioEngineStore'
import { setRecapPlayback } from '@/lib/recapPlayback'
import { playNeedleDrop, playNeedleLift } from './vinylSounds'

/** Where a song's clip starts: past the intro, around where a chorus usually is. */
export function clipStart(track: UnifiedTrack): number | undefined {
  if (track.source === 'radio') return undefined
  const seconds = track.durationMs / 1000
  if (!(seconds > 80)) return 0
  return Math.round(Math.min(Math.max(seconds * 0.3, 30), seconds - 30))
}

interface Options {
  /** What plays: a song or a station; null for silence; undefined keeps what plays. */
  sound: UnifiedTrack | null | undefined
  /** Songs that follow it, so the music keeps going on its own instead of changing with every chapter. */
  then?: UnifiedTrack[]
  /** The needle is up: the music pauses. */
  lifted: boolean
  enabled: boolean
  label: string
}

/**
 * The Recap's soundtrack: each chapter plays its song on the app's own player, the
 * needle dropping in with a little crackle. What you were listening to is put
 * back when the Recap closes (playing again if it was playing), and the clips
 * don't count as listening.
 */
export function useRecapSoundtrack({ sound, then = [], lifted, enabled, label }: Options): void {
  const before = useRef<{ session: PlaybackSession | null; playing: boolean } | null>(null)
  const playingId = useRef<string | null>(null)

  const takeOver = (): void => {
    if (before.current) return
    const player = usePlayerStore.getState()
    before.current = {
      session: player.takeSnapshot(),
      playing: player.status === 'ready' && useAudioEngineStore.getState().transport.isPlaying
    }
    setRecapPlayback(true)
  }

  const giveBack = (): void => {
    const saved = before.current
    if (!saved) return
    before.current = null
    playingId.current = null
    const player = usePlayerStore.getState()
    player.returnTo(saved.session)
    setRecapPlayback(false)
    if (saved.playing && saved.session) void player.play()
  }

  // Closing the Recap gives the player back.
  useEffect(() => giveBack, [])

  const wasLifted = useRef(lifted)
  useEffect(() => {
    if (!enabled) {
      giveBack()
      return
    }
    const player = usePlayerStore.getState()
    const liftedNow = lifted && !wasLifted.current
    const droppedNow = !lifted && wasLifted.current
    wasLifted.current = lifted

    if (lifted) {
      if (liftedNow && before.current) {
        playNeedleLift()
        player.pause()
      }
      return
    }
    if (sound === null) {
      // Silence (e.g. while you guess): the next song starts fresh.
      if (before.current) player.pause()
      playingId.current = null
      return
    }
    if (sound === undefined || sound.id === playingId.current) {
      if (droppedNow && before.current && playingId.current) {
        playNeedleDrop()
        void player.play()
      }
      return
    }
    takeOver()
    playingId.current = sound.id
    // Already on (e.g. after the view reloaded): never start the same song over.
    if (player.current?.id === sound.id && player.status !== 'error') {
      if (player.status === 'idle') void player.play()
      return
    }
    playNeedleDrop()
    void player.playQueue([sound, ...then.filter((t) => t.id !== sound.id)], 0, { label }, { startAt: clipStart(sound) })
    // `label` only names the queue and `then` only what follows; neither should restart the song.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sound, enabled, lifted])
}
