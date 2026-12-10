import { describe, expect, it } from 'vitest'
import { cleanStreamTitle } from '../electron/main/services/streamTitle'

describe('cleanStreamTitle', () => {
  it('cleans plain Artist - Title and decodes HTML entities', () => {
    expect(cleanStreamTitle('Simon &amp; Garfunkel - The Sound of Silence')).toBe(
      'Simon & Garfunkel - The Sound of Silence'
    )
    expect(cleanStreamTitle('Daft Punk - Harder, Better &#39;Live&#39; https://radio.example')).toBe(
      "Daft Punk - Harder, Better 'Live"
    )
  })

  it('parses iHeart-style music spots and drops non-music spots', () => {
    expect(cleanStreamTitle('Queen - text="Bohemian Rhapsody" song_spot="M" MediaBaseId="123"')).toBe(
      'Queen - Bohemian Rhapsody'
    )
    expect(cleanStreamTitle('Station Promo - text="Listen Live" song_spot="T"')).toBe('')
  })

  it('drops placeholders and control characters', () => {
    expect(cleanStreamTitle('Unknown - Unknown')).toBe('')
    expect(cleanStreamTitle('N/A')).toBe('')
    expect(cleanStreamTitle('  \u0000\u0007  ')).toBe('')
  })
})
