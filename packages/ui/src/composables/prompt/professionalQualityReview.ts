import { applyPatchOperationsToText, hashText, protectPromptBlocks, type EvaluationResponse, type PatchOperation } from '@prompt-optimizer/core'

export const PROFESSIONAL_SCORE_TARGET = 90
// One Professional optimization + a bounded number of evaluations. Each additional
// evaluation follows exactly one actual patch, never a speculative model retry.
export const PROFESSIONAL_DEFAULT_EVALUATIONS = 5
export const PROFESSIONAL_MAX_EVALUATIONS = 8
export const normalizeQualityBudget = (value?: number): number =>
  typeof value === 'number' && Number.isSafeInteger(value)
    ? Math.max(1, Math.min(PROFESSIONAL_MAX_EVALUATIONS, value))
    : PROFESSIONAL_DEFAULT_EVALUATIONS
export type QualityReviewStatus = 'evaluating' | 'patching' | 'achieved' | 'exhausted' | 'limit' | 'cancelled' | 'failed'
export interface QualityReviewProgress {
  status: QualityReviewStatus
  score: number | null
  evaluations: number
  maxEvaluations: number
  applied: number
}

interface QualityReviewOptions {
  initialText: string
  maxEvaluations?: number
  evaluate: (text: string) => Promise<EvaluationResponse | null>
  apply: (before: string, after: string, operation: PatchOperation) => boolean
  isCurrent: () => boolean
  onProgress?: (progress: QualityReviewProgress) => void
}

const protectedContents = (text: string) =>
  (protectPromptBlocks(text)?.blocks || []).map(block => block.content)
const placeholders = (text: string) => [...text.matchAll(/\{\{[^{}\r\n]+\}\}/gu)].map(match => match[0]).sort()
const sameList = (left: string[], right: string[]) =>
  left.length === right.length && left.every((item, index) => item === right[index])

function distinctOccurrences(text: string, fragment: string): number {
  let count = 0
  let offset = 0
  while (fragment && (offset = text.indexOf(fragment, offset)) >= 0) {
    count++
    if (count > 1) return count
    offset += fragment.length
  }
  return count
}

function applicablePatch(text: string, operation: PatchOperation, seen: Set<string>, used: Set<string>) {
  if (
    !operation || !['insert', 'replace', 'delete'].includes(operation.op)
    || typeof operation.oldText !== 'string' || typeof operation.newText !== 'string'
    || !operation.oldText || operation.oldText === operation.newText
    || (operation.occurrence === undefined && distinctOccurrences(text, operation.oldText) !== 1)
    || (operation.occurrence !== undefined && (!Number.isInteger(operation.occurrence) || operation.occurrence < 1))
    || (operation.op === 'delete' && operation.newText !== '')
    || (operation.op === 'insert' && !operation.newText.includes(operation.oldText))
  ) return null
  const key = hashText(JSON.stringify([operation.op, operation.oldText, operation.newText, operation.occurrence ?? 1]))
  if (used.has(key)) return null
  const result = applyPatchOperationsToText(text, operation)
  if (!result.ok || result.text === text || !result.text.trim()) return null
  const fingerprint = hashText(result.text)
  if (seen.has(fingerprint)) return null
  // The evaluator must not change previously protected reports/fenced source
  // blocks or literal placeholders, even if it suggests an otherwise exact edit.
  if (!sameList(protectedContents(text), protectedContents(result.text))
      || !sameList(placeholders(text), placeholders(result.text))) return null
  return { text: result.text, key, fingerprint }
}

export async function runProfessionalQualityReview(options: QualityReviewOptions): Promise<QualityReviewProgress> {
  const { evaluate, apply, isCurrent, onProgress } = options
  let text = options.initialText
  let score: number | null = null
  const maxEvaluations = normalizeQualityBudget(options.maxEvaluations)
  let evaluations = 0
  let applied = 0
  const seen = new Set([hashText(text)])
  const used = new Set<string>()
  const publish = (status: QualityReviewStatus): QualityReviewProgress => {
    const progress = { status, score, evaluations, maxEvaluations, applied }
    onProgress?.(progress)
    return progress
  }

  while (evaluations < maxEvaluations) {
    if (!isCurrent()) return publish('cancelled')
    evaluations++
    publish('evaluating')
    let result: EvaluationResponse | null
    try {
      result = await evaluate(text)
    } catch {
      return publish(isCurrent() ? 'failed' : 'cancelled')
    }
    if (!isCurrent()) return publish('cancelled')
    const value = result?.score?.overall
    if (result?.metadata?.overallSource !== 'weighted-dimensions'
        || typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100) {
      // The current text has not been successfully scored.
      score = null
      return publish('failed')
    }
    score = value
    if (score >= PROFESSIONAL_SCORE_TARGET) return publish('achieved')
    if (evaluations >= maxEvaluations) return publish('limit')

    const operationAndPatch = (result?.patchPlan || [])
      .map(operation => ({ operation, patch: applicablePatch(text, operation, seen, used) }))
      .find(candidate => candidate.patch !== null)
    if (!operationAndPatch?.patch) return publish('exhausted')
    if (!isCurrent()) return publish('cancelled')
    publish('patching')
    const { operation, patch } = operationAndPatch
    if (!apply(text, patch.text, operation)) return publish(isCurrent() ? 'failed' : 'cancelled')
    applied++
    used.add(patch.key)
    seen.add(patch.fingerprint)
    text = patch.text
    // Previous numerical rating is for the preceding version, not this text.
    score = null
  }
  return publish('limit')
}
