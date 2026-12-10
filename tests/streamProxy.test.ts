import { describe, expect, it, vi } from 'vitest'

vi.mock('../electron/main/i18n', () => ({ t: (s: string) => s }))

import { icyDemuxer, isPrivateAddress, parseRange } from '../electron/main/services/streamProxy'

describe('streamProxy helpers', () => {
  describe('parseRange', () => {
    it('returns null when no Range header is present', () => {
      expect(parseRange(undefined, 1000)).toBeNull()
    })

    it('parses standard, open-ended and suffix byte ranges', () => {
      expect(parseRange('bytes=0-99', 1000)).toEqual({ start: 0, end: 99 })
      expect(parseRange('bytes=500-', 1000)).toEqual({ start: 500, end: 999 })
      expect(parseRange('bytes=-100', 1000)).toEqual({ start: 900, end: 999 })
      expect(parseRange('bytes=0-5000', 1000)).toEqual({ start: 0, end: 999 })
    })

    it('rejects malformed or out-of-bounds ranges', () => {
      expect(parseRange('bytes=-', 1000)).toBe('invalid')
      expect(parseRange('items=0-5', 1000)).toBe('invalid')
      expect(parseRange('bytes=1000-1050', 1000)).toBe('invalid')
      expect(parseRange('bytes=500-400', 1000)).toBe('invalid')
    })
  })

  describe('isPrivateAddress', () => {
    it('blocks loopback, RFC1918, link-local, CGNAT and IPv4-mapped IPv6 addresses', () => {
      for (const ip of [
        '127.0.0.1',
        '10.0.0.5',
        '172.16.0.1',
        '192.168.1.10',
        '169.254.169.254',
        '100.64.0.1',
        '::1',
        'fc00::1',
        'fe80::1',
        '::ffff:192.168.1.1',
        '::ffff:127.0.0.1'
      ]) {
        expect(isPrivateAddress(ip), ip).toBe(true)
      }
    })

    it('allows public IPv4 and IPv6 addresses', () => {
      for (const ip of ['1.1.1.1', '8.8.8.8', '93.184.216.34', '2606:4700:4700::1111']) {
        expect(isPrivateAddress(ip), ip).toBe(false)
      }
    })
  })

  describe('icyDemuxer', () => {
    it('strips interleaved ICY metadata blocks and emits cleaned stream titles', () => {
      const titles: string[] = []
      const demux = icyDemuxer(4, (title) => titles.push(title))

      const metaText = "StreamTitle='Daft Punk - Get Lucky';"
      const paddedLen = Math.ceil(metaText.length / 16) * 16
      const metaBlock = Buffer.alloc(paddedLen)
      metaBlock.write(metaText, 'utf8')

      const stream = Buffer.concat([
        Buffer.from([1, 2, 3, 4]),
        Buffer.from([paddedLen / 16]),
        metaBlock,
        Buffer.from([5, 6, 7, 8]),
        Buffer.from([0]), // zero-length metadata block
        Buffer.from([9, 10])
      ])

      // Feed byte-by-byte to stress boundary handling.
      const out: Buffer[] = []
      for (let i = 0; i < stream.length; i++) {
        out.push(...demux(stream.subarray(i, i + 1)))
      }

      expect(Buffer.concat(out)).toEqual(Buffer.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]))
      expect(titles).toEqual(['Daft Punk - Get Lucky'])
    })
  })
})
