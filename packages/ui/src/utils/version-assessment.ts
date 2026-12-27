import {
  hashText,
  type PromptAssessmentKind,
  type PromptRecord,
  type VersionAssessment,
} from '@prompt-optimizer/core'

export function exactAssessment(
  record: PromptRecord | undefined,
  kind: PromptAssessmentKind = 'prompt-only',
) {
  const item = record?.metadata?.assessments?.[kind]
  if (
    !record ||
    !item ||
    item.result?.type !== kind ||
    item.versionId !== record.id ||
    item.contentHash !== hashText(record.optimizedPrompt) ||
    item.originHash !== hashText(record.originalPrompt)
  )
    return null
  return item
}
export function latestAssessment(record: PromptRecord) {
  return (
    [exactAssessment(record), exactAssessment(record, 'prompt-iterate')]
      .filter((v): v is VersionAssessment => !!v)
      .sort((a, b) => b.evaluatedAt - a.evaluatedAt)[0] ?? null
  )
}
export function weightedAssessment(record: PromptRecord): VersionAssessment | null {
  const item = latestAssessment(record)
  return item?.result.metadata?.overallSource === 'weighted-dimensions' &&
    Number.isFinite(item.result.score.overall)
    ? item
    : null
}
export function bestAssessedVersion(records: readonly PromptRecord[]) {
  let best: PromptRecord | undefined
  let high = -1
  for (const record of records) {
    const item = weightedAssessment(record)
    if (item && item.result.score.overall > high) {
      best = record
      high = item.result.score.overall
    }
  }
  return best
}
