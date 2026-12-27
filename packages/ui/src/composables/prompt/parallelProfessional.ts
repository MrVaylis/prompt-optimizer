import {
  hashText,
  type EvaluationResponse,
  type IHistoryManager,
  type IPromptService,
  type IEvaluationService,
  type PromptRecord,
} from '@prompt-optimizer/core'
import type { AppServices } from '../../types/services'

export const COLUMNS = ['A', 'B', 'C', 'D'] as const
export type Column = (typeof COLUMNS)[number]
export const PROFESSIONAL = 'user-prompt-professional'
export const PREF = 'basic-user:parallel-professional:v1'
export type Stage =
  | 'optimizing'
  | 'evaluating'
  | 'scored'
  | 'unscored'
  | 'optError'
  | 'evalError'
  | 'cancelled'
export interface Candidate {
  id: Column
  model: string
  stage: Stage
  text: string
  complete: boolean
  configHash?: string
  evaluatorHash?: string
  evaluatedAt?: number
  result?: EvaluationResponse
  recordId?: string
}
export interface Run {
  id: string
  startedAt: number
  origin: string
  judge: string
  locale: string
  rows: Candidate[]
}
export function weighted(result?: EvaluationResponse) {
  const score = result?.score?.overall
  return result?.type === 'prompt-only' &&
    result.metadata?.overallSource === 'weighted-dimensions' &&
    typeof score === 'number' &&
    Number.isFinite(score) &&
    score >= 0 &&
    score <= 100
    ? score
    : null
}
/** Stable ties (A first), no rank for partial streams, model-only ratings or failed evaluations. */
export function bestRow(rows: readonly Candidate[]) {
  return rows.reduce<Candidate | undefined>((best, row) => {
    const score = weighted(row.result)
    return row.stage === 'scored' && row.complete && score !== null && score > (weighted(best?.result) ?? -1)
      ? row
      : best
  }, undefined)
}

interface Ports {
  prompt: Pick<IPromptService, 'optimizePromptStream'>
  evaluator: Pick<IEvaluationService, 'evaluateStream'>
  configHash: (model: string, locale: string) => Promise<string>
}
export function parallelPorts(services: AppServices): Ports {
  if (!services.evaluationService || !services.historyManager.saveAssessment)
    throw new Error('Services unavailable')
  return {
    prompt: services.promptService,
    evaluator: services.evaluationService,
    async configHash(key, locale) {
      const m = await services.modelManager.getModel(key)
      if (!m?.enabled) throw new Error('Model unavailable')
      // Keys/credentials, hosts and request bodies do not belong in history metadata.
      return hashText(
        JSON.stringify([
          key,
          m.providerId,
          m.modelMeta.id,
          m.modelMeta.defaultParameterValues,
          m.paramOverrides,
          locale,
        ]),
      )
    },
  }
}
export function createRun(origin: string, models: readonly string[], judge: string, locale: string): Run {
  if (!origin.trim() || !judge || models.length !== COLUMNS.length || models.some((v) => !v))
    throw new Error('Incomplete configuration')
  return {
    id: crypto.randomUUID(),
    startedAt: Date.now(),
    origin,
    judge,
    locale,
    rows: COLUMNS.map((id, i) => ({ id, model: models[i], stage: 'optimizing', text: '', complete: false })),
  }
}

/** Immediately dispatch four independent, single-pass workflows. The original, settings and
 * evaluation target are snapshotted before awaiting any provider. No auto-resubmit or patch loop. */
export function executeRun(run: Run, ports: Ports, changed: () => void) {
  const { origin, judge, locale } = run
  const controllers = new Map<Column, AbortController>()
  const gotConfig = new Map<string, Promise<string>>()
  const config = (key: string) => {
    if (!gotConfig.has(key)) gotConfig.set(key, ports.configHash(key, locale))
    return gotConfig.get(key)!
  }
  async function one(row: Candidate) {
    const { model } = row
    const controller = new AbortController()
    controllers.set(row.id, controller)
    const { signal } = controller
    const live = (stage: Stage) => !signal.aborted && row.stage === stage
    try {
      // Reject missing/disabled evaluator before buying an optimization.
      const [modelHash, evalHash] = await Promise.all([config(model), config(judge)])
      if (signal.aborted) return
      row.configHash = modelHash
      row.evaluatorHash = evalHash
      let failure = false
      let completed = false
      await ports.prompt.optimizePromptStream(
        { targetPrompt: origin, optimizationMode: 'user', modelKey: model, templateId: PROFESSIONAL },
        {
          signal,
          onToken(token) {
            if (live('optimizing') && !completed) {
              row.text += token
              changed()
            }
          },
          onError() {
            failure = true
          },
          onComplete(response) {
            if (!live('optimizing') || completed) return
            if (typeof response?.content === 'string') row.text = response.content
            completed = true
          },
        },
      )
      if (signal.aborted) return
      if (failure || !completed || !row.text.trim()) throw new Error('Optimization incomplete')
      const target = row.text
      row.complete = true
      row.stage = 'evaluating'
      row.evaluatedAt = Date.now()
      changed()
      let result: EvaluationResponse | undefined
      await ports.evaluator.evaluateStream(
        {
          type: 'prompt-only',
          mode: { functionMode: 'basic', subMode: 'user' },
          responseLocale: locale,
          evaluationModelKey: judge,
          target: { workspacePrompt: target, referencePrompt: origin },
        },
        {
          signal,
          onToken() {},
          onError() {
            failure = true
          },
          onComplete(value) {
            if (live('evaluating') && !result) result = value
          },
        },
      )
      if (signal.aborted) return
      if (failure || !result || result.type !== 'prompt-only') throw new Error('Evaluation incomplete')
      row.result = result
      row.stage = weighted(result) === null ? 'unscored' : 'scored'
    } catch {
      if (!signal.aborted) row.stage = row.complete ? 'evalError' : 'optError'
    } finally {
      controllers.delete(row.id)
      changed()
    }
  }
  const done = Promise.all(run.rows.map(one))
  function cancel(id?: Column) {
    for (const row of run.rows) {
      if ((!id || id === row.id) && controllers.has(row.id)) {
        row.stage = 'cancelled'
        controllers.get(row.id)!.abort()
      }
    }
    changed()
  }
  return { done, cancel }
}

/** Commit A–D in stable order. When A failed, the first complete candidate anchors the
 * chain. previousId always points to that root, not to the previous sibling. */
export async function archiveRun(run: Run, history: IHistoryManager): Promise<boolean> {
  let root: PromptRecord | undefined
  let ok = true
  for (const row of run.rows) {
    if (!row.complete) continue
    const contentHash = hashText(row.text),
      originHash = hashText(run.origin)
    try {
      const params = {
        originalPrompt: run.origin,
        optimizedPrompt: row.text,
        modelKey: row.model,
        templateId: PROFESSIONAL,
        metadata: {
          functionMode: 'basic',
          optimizationMode: 'user' as const,
          parallelProfessional: {
            runId: run.id,
            column: row.id,
            startedAt: run.startedAt,
            originHash,
            contentHash,
            configHash: row.configHash,
            evaluatorHash: row.evaluatorHash,
            judge: run.judge,
            locale: run.locale,
            stage: row.stage,
          },
        },
      }
      const chain = root
        ? await history.addIteration({ ...params, chainId: root.chainId, previousId: root.id })
        : await history.createNewChain({
            ...params,
            id: crypto.randomUUID(),
            timestamp: run.startedAt,
            type: 'userOptimize',
          })
      root ??= chain.rootRecord
      const record = chain.currentRecord
      row.recordId = record.id
      if (row.result && row.evaluatedAt && row.evaluatorHash) {
        if (
          !(await history.saveAssessment?.(record.id, row.text, {
            versionId: record.id,
            runId: run.id,
            originHash,
            contentHash,
            modelKey: run.judge,
            configHash: row.evaluatorHash,
            evaluatedAt: row.evaluatedAt,
            targetFingerprint: hashText(JSON.stringify([row.text, null])),
            result: row.result,
          }))
        )
          ok = false
      }
    } catch {
      ok = false
    }
  }
  return ok
}

// Preferences contain a small pointer, not a second copy of the user's prompts and results.
export function receipt(run: Run) {
  return {
    id: run.id,
    startedAt: run.startedAt,
    originHash: hashText(run.origin),
    judge: run.judge,
    locale: run.locale,
    rows: run.rows.map(({ id, model, stage, recordId }) => ({ id, model, stage, recordId })),
  }
}
export async function replayRun(
  info: ReturnType<typeof receipt>,
  history: IHistoryManager,
  origin: string,
): Promise<Run | undefined> {
  if (
    !info ||
    info.originHash !== hashText(origin) ||
    info.rows?.length !== 4 ||
    !info.rows.every((row, i) => row.id === COLUMNS[i])
  )
    return
  const rows = await Promise.all(
    info.rows.map(async (descriptor) => {
      const row: Candidate = { ...descriptor, complete: false, text: '' }
      if (row.recordId) {
        const record = await history.getRecord(row.recordId)
        const meta = record.metadata?.parallelProfessional
        if (
          meta?.runId !== info.id ||
          meta.column !== row.id ||
          record.originalPrompt !== origin ||
          record.modelKey !== row.model ||
          meta.contentHash !== hashText(record.optimizedPrompt)
        )
          throw new Error('Stale history')
        row.text = record.optimizedPrompt
        row.complete = true
        const assessment = record.metadata?.assessments?.['prompt-only']
        if (
          assessment?.runId === info.id &&
          assessment.versionId === record.id &&
          assessment.modelKey === info.judge &&
          assessment.contentHash === meta.contentHash &&
          assessment.originHash === info.originHash
        )
          row.result = assessment.result
      }
      if (row.stage === 'scored' && weighted(row.result) === null) row.stage = 'unscored'
      return row
    }),
  )
  return { id: info.id, startedAt: info.startedAt, origin, judge: info.judge, locale: info.locale, rows }
}
