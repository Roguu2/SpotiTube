import { describe, expect, it } from 'vitest'
import { HttpError, isTransientNetworkError, withTimeout } from '../electron/main/services/http'

describe('http helpers', () => {
  it('classifies transient network and server errors separately from 4xx client errors', () => {
    expect(isTransientNetworkError(new HttpError(429, 'https://api.spotify.com/v1/me', ''))).toBe(true)
    expect(isTransientNetworkError(new HttpError(503, 'https://api.spotify.com/v1/me', ''))).toBe(true)
    expect(isTransientNetworkError(new HttpError(400, 'https://accounts.spotify.com/api/token', 'invalid_grant'))).toBe(false)
    expect(isTransientNetworkError(new HttpError(401, 'https://api.spotify.com/v1/me', ''))).toBe(false)
    expect(isTransientNetworkError(new TypeError('fetch failed'))).toBe(true)
    expect(isTransientNetworkError(new Error('connect ETIMEDOUT'))).toBe(true)
    expect(isTransientNetworkError(new Error('Playlist not found'))).toBe(false)
  })

  it('resolves before the timeout and rejects with the given message when stalled', async () => {
    await expect(withTimeout(Promise.resolve('ok'), 200, 'timed out')).resolves.toBe('ok')
    const stalled = new Promise<string>(() => undefined)
    await expect(withTimeout(stalled, 20, 'Spotify did not respond in time')).rejects.toThrow(
      'Spotify did not respond in time'
    )
  })
})
