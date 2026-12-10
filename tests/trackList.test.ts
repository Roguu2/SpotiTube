import { describe, expect, it } from 'vitest'
import { computeVisibleRange } from '@/components/library/TrackList'

describe('computeVisibleRange', () => {
  it('returns empty range for empty lists', () => {
    expect(computeVisibleRange(0, 56, 0, 800)).toEqual({ start: 0, end: 0 })
  })

  it('computes bounded visible slice with overscan for a 5,000-track playlist', () => {
    expect(computeVisibleRange(5_000, 56, 0, 560, 10)).toEqual({ start: 0, end: 20 })
    expect(computeVisibleRange(5_000, 56, 56 * 1000, 560, 10)).toEqual({ start: 990, end: 1020 })
    expect(computeVisibleRange(5_000, 56, 56 * 4995, 560, 10)).toEqual({ start: 4985, end: 5000 })
  })

  it('clamps negative scroll offset when scrolled above the list header', () => {
    expect(computeVisibleRange(500, 56, -300, 560, 5)).toEqual({ start: 0, end: 15 })
  })
})
