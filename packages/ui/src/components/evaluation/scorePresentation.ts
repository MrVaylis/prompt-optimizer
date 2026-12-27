import type { ScoreLevel } from './types'

export function calculateScoreLevel(score: number | null | undefined): ScoreLevel | null {
  if (score == null || !Number.isFinite(score)) return null
  if (score >= 90) return 'excellent'
  if (score >= 80) return 'good'
  if (score >= 60) return 'acceptable'
  if (score >= 40) return 'poor'
  return 'very-poor'
}

type ScoreTone = 'success' | 'info' | 'warning' | 'error' | 'default'

const tones: Record<ScoreLevel, Exclude<ScoreTone, 'default'>> = {
  excellent: 'success',
  good: 'info',
  acceptable: 'warning',
  poor: 'error',
  'very-poor': 'error',
}

/** Use the detailed analysis palette for every score surface. */
export function scorePresentation(level: ScoreLevel | null) {
  const tone: ScoreTone = level ? tones[level] : 'default'
  const color = tone === 'default' ? 'var(--ui-text-2)' : `var(--ui-${tone})`
  const fill = tone === 'default' ? 'var(--ui-surface-muted)' : `var(--ui-${tone}-soft)`
  return {
    tone,
    color,
    fill,
    text: `color-mix(in srgb, ${color} 55%, var(--ui-text-1))`,
    progressStatus: tone === 'info' ? ('default' as const) : tone,
  }
}

export function scoreStyle(level: ScoreLevel | null) {
  const { color, fill, text } = scorePresentation(level)
  return { '--score-color': color, '--score-fill': fill, '--score-text': text }
}

export function scoreLevelLabel(level: ScoreLevel): string {
  return `evaluation.level.${level === 'very-poor' ? 'veryPoor' : level}`
}
