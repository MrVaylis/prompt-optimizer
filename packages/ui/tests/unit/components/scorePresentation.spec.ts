import { describe, expect, it } from 'vitest'
import { calculateScoreLevel, scorePresentation, scoreStyle, scoreLevelLabel } from '../../../src/components/evaluation/scorePresentation'

describe('Shared evaluation score scale', () => {
  it.each([
    [0, 'very-poor', 'error'],
    [39, 'very-poor', 'error'],
    [40, 'poor', 'error'],
    [59, 'poor', 'error'],
    [60, 'acceptable', 'warning'],
    [78, 'acceptable', 'warning'],
    [79, 'acceptable', 'warning'],
    [80, 'good', 'info'],
    [85, 'good', 'info'],
    [86, 'good', 'info'],
    [88, 'good', 'info'],
    [89, 'good', 'info'],
    [90, 'excellent', 'success'],
    [93, 'excellent', 'success'],
    [100, 'excellent', 'success'],
  ] as const)('uses the same theme tokens for %s', (score, expectedLevel, tone) => {
    const level = calculateScoreLevel(score)
    expect(level).toBe(expectedLevel)
    expect(scorePresentation(level).tone).toBe(tone)
    expect(scoreStyle(level)['--score-color']).toBe(`var(--ui-${tone})`)
    expect(scoreStyle(level)['--score-fill']).toBe(`var(--ui-${tone}-soft)`)
    expect(scorePresentation(level).progressStatus).toBe(tone === 'info' ? 'default' : tone)
    expect(scoreLevelLabel(level!)).toBe(`evaluation.level.${level === 'very-poor' ? 'veryPoor' : level}`)
  })

  it('keeps missing and invalid scores neutral', () => {
    for (const score of [null, undefined, NaN, Infinity]) {
      expect(calculateScoreLevel(score)).toBeNull()
      expect(scorePresentation(calculateScoreLevel(score)).tone).toBe('default')
    }
  })
})
