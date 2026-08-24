import { describe, expect, it } from 'vitest'
import { DEFAULT_FONT_SIZE, MAX_FONT_SIZE, MIN_FONT_SIZE, clampFontSize } from './CodeEditor'

describe('editor text size', () => {
  it('has a sensible default inside the allowed range', () => {
    expect(DEFAULT_FONT_SIZE).toBeGreaterThanOrEqual(MIN_FONT_SIZE)
    expect(DEFAULT_FONT_SIZE).toBeLessThanOrEqual(MAX_FONT_SIZE)
  })

  it('will not shrink past the minimum', () => {
    expect(clampFontSize(MIN_FONT_SIZE - 5)).toBe(MIN_FONT_SIZE)
    expect(clampFontSize(-100)).toBe(MIN_FONT_SIZE)
  })

  it('will not grow past the maximum', () => {
    expect(clampFontSize(MAX_FONT_SIZE + 5)).toBe(MAX_FONT_SIZE)
    expect(clampFontSize(9999)).toBe(MAX_FONT_SIZE)
  })

  it('rounds to whole pixels', () => {
    expect(clampFontSize(15.4)).toBe(15)
    expect(clampFontSize(15.6)).toBe(16)
  })

  it('leaves valid sizes alone', () => {
    for (let size = MIN_FONT_SIZE; size <= MAX_FONT_SIZE; size++) {
      expect(clampFontSize(size)).toBe(size)
    }
  })

  it('falls back to the default on a corrupted saved value', () => {
    // progress.json is a plain file a pupil could edit or truncate. NaN slips
    // through Math.min/Math.max, so it needs an explicit guard.
    expect(clampFontSize(Number.NaN)).toBe(DEFAULT_FONT_SIZE)
    expect(clampFontSize(Number.POSITIVE_INFINITY)).toBe(DEFAULT_FONT_SIZE)
    expect(clampFontSize(undefined as unknown as number)).toBe(DEFAULT_FONT_SIZE)
  })
})
