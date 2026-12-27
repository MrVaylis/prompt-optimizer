import { hashText, type VersionAssessment } from '@prompt-optimizer/core'

/** One version zero per optimization chain, scoped to its workspace session. */
export interface OriginalReview {
  chain: string
  source: string
  assessment: VersionAssessment
}

export const ORIGINAL_REVIEW_LIMIT = 24

export function restoreOriginalReviews(value: unknown): OriginalReview[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((row): row is OriginalReview => {
      if (!row || typeof row.chain !== 'string' || typeof row.source !== 'string') return false
      const a = row.assessment
      return (
        a?.versionId === 'v0' &&
        a.originHash === hashText(row.source) &&
        a.contentHash === a.originHash &&
        a.result?.type === 'prompt-only' &&
        Number.isFinite(a.result.score?.overall) &&
        Array.isArray(a.result.score.dimensions)
      )
    })
    .slice(-ORIGINAL_REVIEW_LIMIT)
}
