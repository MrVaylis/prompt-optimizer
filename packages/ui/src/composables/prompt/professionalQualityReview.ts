import {
  applyPatchOperationsToText,
  hashText,
  protectPromptBlocks,
  type EvaluationResponse,
  type PatchOperation,
} from '@prompt-optimizer/core'

export const PROFESSIONAL_SCORE_TARGET = 90
// One Professional optimization + a bounded number of evaluations. Each additional
// evaluation follows exactly one actual patch, never a speculative model retry.
export const PROFESSIONAL_DEFAULT_EVALUATIONS = 5
export const PROFESSIONAL_MAX_EVALUATIONS = 8
export const normalizeQualityBudget = (value?: number): number =>
  typeof value === 'number' && Number.isSafeInteger(value)
    ? Math.max(1, Math.min(PROFESSIONAL_MAX_EVALUATIONS, value))
    : PROFESSIONAL_DEFAULT_EVALUATIONS
export type QualityReviewStatus =
  | 'evaluating'
  | 'patching'
  | 'achieved'
  | 'exhausted'
  | 'limit'
  | 'cancelled'
  | 'failed'
export type QualityMethod = 'professional' | 'patch' | 'targeted' | 'rewrite'
export interface QualityStep {
  index: number
  method: QualityMethod
  versionId?: string
  previous: number | null
  score: number | null
  best: number | null
  time: number
  status: 'pending' | 'scored' | 'failed' | 'cancelled'
}
export interface QualityReviewProgress {
  steps?: QualityStep[]
  bestVersionId?: string
  bestScore?: number | null
  calls?: number
  maxCalls?: number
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
  prepare?: (text: string, method: QualityMethod, sourceVersionId?: string) => Promise<string | undefined>
  revise?: (
    text: string,
    result: EvaluationResponse,
    method: 'targeted' | 'rewrite',
    suggestion: string,
  ) => Promise<string | null>
  applyRevision?: (before: string, after: string) => boolean
  apply: (before: string, after: string, operation: PatchOperation) => boolean
  isCurrent: () => boolean
  onProgress?: (progress: QualityReviewProgress) => void
}

const protectedContents = (text: string) =>
  (protectPromptBlocks(text)?.blocks || []).map((block) => block.content)
const placeholders = (text: string) =>
  [...text.matchAll(/\{\{[^{}\r\n]+\}\}/gu)].map((match) => match[0]).sort()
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
    !operation ||
    !['insert', 'replace', 'delete'].includes(operation.op) ||
    typeof operation.oldText !== 'string' ||
    typeof operation.newText !== 'string' ||
    !operation.oldText ||
    operation.oldText === operation.newText ||
    (operation.occurrence === undefined && distinctOccurrences(text, operation.oldText) !== 1) ||
    (operation.occurrence !== undefined &&
      (!Number.isInteger(operation.occurrence) || operation.occurrence < 1)) ||
    (operation.op === 'delete' && operation.newText !== '') ||
    (operation.op === 'insert' && !operation.newText.includes(operation.oldText))
  )
    return null
  const key = hashText(
    JSON.stringify([operation.op, operation.oldText, operation.newText, operation.occurrence ?? 1]),
  )
  if (used.has(key)) return null
  const result = applyPatchOperationsToText(text, operation)
  if (!result.ok || result.text === text || !result.text.trim()) return null
  const fingerprint = hashText(result.text)
  if (seen.has(fingerprint)) return null
  // The evaluator must not change previously protected reports/fenced source
  // blocks or literal placeholders, even if it suggests an otherwise exact edit.
  if (
    !sameList(protectedContents(text), protectedContents(result.text)) ||
    !sameList(placeholders(text), placeholders(result.text))
  )
    return null
  return { text: result.text, key, fingerprint }
}

export async function runProfessionalQualityReview(
  options: QualityReviewOptions,
): Promise<QualityReviewProgress> {
  const { evaluate, apply, isCurrent, onProgress } = options
  let text = options.initialText
  let score: number | null = null
  const maxEvaluations = normalizeQualityBudget(options.maxEvaluations)
  let evaluations = 0
  let applied = 0
  const seen = new Set([hashText(text)])
  const used = new Set<string>()
  const steps: QualityStep[] = []
  type Rated = { text: string; result: EvaluationResponse; id?: string }
  const candidates: Rated[] = []
  let best: Rated | undefined
  let sourceVersionId: string | undefined,
    sourceScore: number | null = null
  let method: QualityMethod = 'professional'
  let calls = 1 // The initial Professional optimization is already complete.
  const maxCalls = 1 + maxEvaluations + (options.revise ? maxEvaluations - 1 : 0)
  const publish = (status: QualityReviewStatus): QualityReviewProgress => {
    const step = steps.at(-1)
    if (step?.status === 'pending' && (status === 'cancelled' || status === 'failed')) step.status = status
    const terminal = ['achieved', 'limit', 'exhausted', 'cancelled', 'failed'].includes(status)
    const progress = {
      status,
      score: terminal ? (best?.result.score.overall ?? null) : score,
      evaluations,
      maxEvaluations,
      applied,
      calls,
      maxCalls,
      bestScore: best?.result.score.overall ?? null,
      bestVersionId: best?.id,
      steps: steps.map((row) => ({ ...row })),
    }
    onProgress?.(progress)
    return progress
  }
  while (evaluations < maxEvaluations && calls < maxCalls) {
    if (!isCurrent()) return publish('cancelled')
    const step: QualityStep = {
      index: evaluations + 1,
      method,
      previous: sourceScore,
      score: null,
      best: best?.result.score.overall ?? null,
      time: Date.now(),
      status: 'pending',
    }
    steps.push(step)
    score = null
    try {
      if (options.prepare) step.versionId = await options.prepare(text, method, sourceVersionId)
    } catch {
      return publish(isCurrent() ? 'failed' : 'cancelled')
    }
    if (!isCurrent()) return publish('cancelled')
    calls++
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
    if (
      !result ||
      result.metadata?.overallSource !== 'weighted-dimensions' ||
      typeof value !== 'number' ||
      !Number.isFinite(value) ||
      value < 0 ||
      value > 100
    )
      return publish('failed')
    score = value
    step.score = value
    step.status = 'scored'
    const candidate: Rated = { text, result, id: step.versionId }
    candidates.push(candidate)
    if (!best || value >= best.result.score.overall) best = candidate
    step.best = best.result.score.overall
    if (value >= PROFESSIONAL_SCORE_TARGET) return publish('achieved')
    const bases = options.revise ? [...new Set([candidate, best, candidates[0]])] : [candidate]
    let changed = false
    for (const base of bases) {
      for (const operation of base.result.patchPlan || []) {
        const patch = applicablePatch(base.text, operation, seen, used)
        if (!patch) continue
        if (evaluations >= maxEvaluations || calls >= maxCalls) return publish('limit')
        publish('patching')
        if (!isCurrent()) return publish('cancelled')
        // For a branch from an earlier snapshot do not replay its patch on the current text.
        if (
          base === candidate
            ? !apply(text, patch.text, operation)
            : !options.applyRevision?.(text, patch.text)
        )
          return publish(isCurrent() ? 'failed' : 'cancelled')
        sourceVersionId = base.id
        sourceScore = base.result.score.overall
        applied++
        used.add(patch.key)
        seen.add(patch.fingerprint)
        text = patch.text
        method = 'patch'
        changed = true
        break
      }
      if (changed) break
    }
    if (changed) continue
    if (!options.revise) return publish('exhausted')
    for (const base of [...new Set([best, candidate, candidates[0]])]) {
      const tasks = [
        ...base.result.improvements
          .filter((s) => s.trim())
          .map((suggestion) => ({ kind: 'targeted' as const, suggestion })),
        { kind: 'rewrite' as const, suggestion: base.result.summary },
      ]
      for (const { kind, suggestion } of tasks) {
        const key = hashText(JSON.stringify([hashText(base.text), kind, suggestion]))
        if (used.has(key)) continue
        if (evaluations >= maxEvaluations || calls + 2 > maxCalls) return publish('limit')
        if (!isCurrent()) return publish('cancelled')
        used.add(key)
        calls++
        publish('patching')
        let proposed: string | null
        try {
          proposed = await options.revise(base.text, base.result, kind, suggestion)
        } catch {
          return publish(isCurrent() ? 'failed' : 'cancelled')
        }
        if (!isCurrent()) return publish('cancelled')
        if (
          !proposed?.trim() ||
          seen.has(hashText(proposed)) ||
          !sameList(protectedContents(base.text), protectedContents(proposed)) ||
          !sameList(placeholders(base.text), placeholders(proposed))
        )
          continue
        if (!options.applyRevision?.(text, proposed)) return publish('failed')
        sourceVersionId = base.id
        sourceScore = base.result.score.overall
        seen.add(hashText(proposed))
        applied++
        text = proposed
        method = kind
        changed = true
        break
      }
      if (changed) break
    }
    if (!changed) return publish('exhausted')
  }
  return publish('limit')
}
