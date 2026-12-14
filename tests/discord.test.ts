import { describe, expect, it } from 'vitest'
import type { PresenceInfo } from '@core/ipc'
import { activityFor } from '../electron/main/services/discord'

const sampleTrack: PresenceInfo = {
  title: 'Blinding Lights',
  artists: 'The Weeknd',
  album: 'After Hours',
  artworkUrl: 'https://i.scdn.co/image/cover.jpg',
  source: 'spotify',
  url: 'https://open.spotify.com/track/0VjIjW4GlUZAMYd2vXMi3b',
  isPlaying: true,
  position: 42,
  duration: 200
}

describe('Discord Rich Presence activityFor', () => {
  it('maps status_display_type for track, artist and app modes', () => {
    expect(activityFor(sampleTrack, 'track').status_display_type).toBe(2)
    expect(activityFor(sampleTrack, 'artist').status_display_type).toBe(1)
    expect(activityFor(sampleTrack, 'app').status_display_type).toBe(0)
  })

  it('uses clean artist state and clickable URLs for title and cover art', () => {
    const activity = activityFor(sampleTrack, 'track')
    expect(activity.type).toBe(2)
    expect(activity.details).toBe('Blinding Lights')
    expect(activity.details_url).toBe(sampleTrack.url)
    expect(activity.state).toBe('The Weeknd')
    expect(activity.assets).toMatchObject({
      large_image: sampleTrack.artworkUrl,
      large_text: 'After Hours',
      large_url: sampleTrack.url,
      small_image: 'spotitube',
      small_text: 'SpotiTube'
    })
    expect(activity.buttons).toEqual([{ label: 'Open on Spotify', url: sampleTrack.url }])
  })

  it('formats live radio tooltip cleanly without an end timestamp', () => {
    const radio: PresenceInfo = {
      title: 'Midnight Jazz',
      artists: 'Miles Davis',
      album: 'Radio 357',
      source: 'radio',
      isPlaying: true,
      position: 15,
      duration: 0
    }
    const activity = activityFor(radio, 'track')
    expect(activity.assets).toMatchObject({
      large_image: 'spotitube',
      large_text: 'LIVE · Radio 357'
    })
    expect(activity.timestamps).not.toHaveProperty('end')
  })
})
