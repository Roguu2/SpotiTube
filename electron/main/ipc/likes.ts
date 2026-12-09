import { IpcChannels, type LikeResult } from '@core/ipc'
import type { UnifiedTrack } from '@core/types'
import type { HybridProvider } from '../providers/hybrid/HybridProvider'
import type { SpotifyProvider } from '../providers/spotify/SpotifyProvider'
import type { YouTubeClient } from '../services/youtube'
import { likesTarget, type ServiceLikes } from '../services/likesTarget'
import { errorMessage } from '../services/http'
import { handle, requireTrack } from './handle'
import { notifyLibraryChanged } from './library'
import { t } from '../i18n'

interface LikesIpcDeps {
  hybrid: HybridProvider
  spotify: SpotifyProvider
  youtube: YouTubeClient
  serviceLikes: ServiceLikes
}

/** youtubei.js errors spell out the whole request URL; the status is what matters to a person. */
function friendlyError(error: unknown): string {
  const message = errorMessage(error)
  const status = /status code (\d{3})/.exec(message)?.[1]
  if (status === '401' || status === '403') return t('your sign-in has expired — reconnect it in Settings')
  return status ? t('it refused (HTTP {status})', { status }) : message
}

/**
 * Hearts go into a SpotiTube playlist (Liked songs, or your own one picked in
 * Settings), or into a Spotify / YouTube Music playlist picked there. They are
 * also saved to the track's service likes when that account is connected.
 */
export function registerLikesIpc({ hybrid, spotify, youtube, serviceLikes }: LikesIpcDeps): void {
  handle(IpcChannels.likesGetIds, async () => {
    const own = hybrid.likedTrackIds()
    const target = likesTarget()
    if (!target || target.kind === 'own') return own
    // Hearts a service playlist couldn't hold sit in Liked songs; both count.
    return [...new Set([...own, ...(await serviceLikes.ids(target))])]
  })

  handle(IpcChannels.likesSet, async (value: unknown, liked: unknown): Promise<LikeResult> => {
    const track = requireTrack(value)
    const on = liked === true
    const target = likesTarget()
    const external = target !== null && target.kind !== 'own' && serviceLikes.canHold(target, track)

    // An un-heart also clears a copy left in Liked songs from before the target was picked.
    if (!external || !on) hybrid.setLiked(track, on)
    notifyLibraryChanged()

    const serviceError = await saveToServiceLikes(track, on, spotify, youtube)
    let targetError: string | undefined
    if (external) {
      try {
        await serviceLikes.set(target, track, on)
        notifyLibraryChanged()
      } catch (error) {
        targetError = friendlyError(error)
      }
    }

    const fellBack = on && target !== null && target.kind !== 'own' && !external
    const error = targetError ?? serviceError.error
    return { liked: on, service: serviceError.service, fellBack, ...(error ? { serviceError: error } : {}) }
  })
}

/** Saves the heart to the track's own service likes, when that account is connected. */
async function saveToServiceLikes(
  track: UnifiedTrack,
  on: boolean,
  spotify: SpotifyProvider,
  youtube: YouTubeClient
): Promise<{ service: LikeResult['service']; error?: string }> {
  // Sample tracks only exist in SpotiTube.
  if (track.providerId === 'demo') return { service: null }
  try {
    if (track.source === 'spotify' && spotify.isAuthenticated()) {
      await spotify.setSaved(track.sourceTrackId, on)
      return { service: 'spotify' }
    }
    if (track.source === 'ytmusic' && youtube.hasCookie()) {
      const yt = await youtube.getAuthenticated()
      // As YouTube Music's own web client does it. youtubei.js's interact.like() sends these as the TV
      // client, which a browser-cookie session can't use (YouTube answers 400).
      await yt.actions.execute(on ? '/like/like' : '/like/removelike', {
        target: { videoId: track.streamVideoId ?? track.sourceTrackId },
        client: 'YTMUSIC'
      })
      return { service: 'ytmusic' }
    }
  } catch (error) {
    return { service: null, error: friendlyError(error) }
  }
  return { service: null }
}
