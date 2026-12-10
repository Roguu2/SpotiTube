import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: { getVersion: () => '0.0.0-test' } }))

import { cleanArtist, cleanTitle, parseLrc } from '../electron/main/services/lyrics'

describe('lyrics', () => {
  it('parses synced LRC timestamps, handles multi-stamp lines and sorts chronologically', () => {
    const lrc = [
      '[ar:Artist]',
      '[ti:Song]',
      '[00:12.50]Second line',
      '[00:05.00][01:02:25]Chorus',
      'not a timed line'
    ].join('\n')

    expect(parseLrc(lrc)).toEqual([
      { time: 5, text: 'Chorus' },
      { time: 12.5, text: 'Second line' },
      { time: 62.25, text: 'Chorus' }
    ])
  })

  it('strips streaming decorations from titles without harming clean titles', () => {
    expect(cleanTitle('Bohemian Rhapsody (2011 Remaster)')).toBe('Bohemian Rhapsody')
    expect(cleanTitle('Song Name [Official Video]')).toBe('Song Name')
    expect(cleanTitle('Song Name - Radio Edit')).toBe('Song Name')
    expect(cleanTitle('Song Name (Acoustic)')).toBe('Song Name (Acoustic)')
  })

  it('strips Topic and VEVO suffixes from artist names', () => {
    expect(cleanArtist('Daft Punk - Topic')).toBe('Daft Punk')
    expect(cleanArtist('TheWeekndVEVO')).toBe('TheWeeknd')
  })
})
