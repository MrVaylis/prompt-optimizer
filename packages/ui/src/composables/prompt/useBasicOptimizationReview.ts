import { ref, shallowRef, watch, type Ref } from 'vue'
import {
  PROFESSIONAL_90_TEMPLATE_ID,
  type EvaluationResponse,
  type PatchOperation,
} from '@prompt-optimizer/core'
import {
  normalizeQualityBudget,
  runProfessionalQualityReview,
  type QualityReviewProgress,
  type QualityMethod,
} from './professionalQualityReview'

interface BasicOptimizationReviewOptions {
  input: Readonly<Ref<string>>
  output: Readonly<Ref<string>>
  version: Readonly<Ref<string>>
  templateId: Readonly<Ref<string | null>>
  qualityBudget: Readonly<Ref<number>>
  optimize: () => Promise<string | null>
  cancelOptimize: () => void
  clearAnalysis: () => void
  preference: {
    initialize: () => Promise<void>
    enabled: Readonly<Ref<boolean>>
    ready: Readonly<Ref<boolean>>
  }
  evaluate: (text: string, original: string) => Promise<EvaluationResponse | null>
  applyPatch: (before: string, after: string, operation: PatchOperation) => boolean
  extended?: Readonly<Ref<boolean>>
  prepare?: (
    text: string,
    method: QualityMethod,
    current: () => boolean,
    sourceVersionId?: string,
  ) => Promise<(() => void) | null>
  selectBest?: (id: string) => void
  revise?: (
    text: string,
    result: EvaluationResponse,
    method: 'targeted' | 'rewrite',
    suggestion: string,
    signal: AbortSignal,
  ) => Promise<string | null>
  applyRevision?: (before: string, after: string) => boolean
  saveWorkspace?: () => Promise<unknown>
}

export function useBasicOptimizationReview(options: BasicOptimizationReviewOptions) {
  const phase = ref<'optimizing' | 'reviewing' | null>(null)
  const busy = ref(false)
  const qualityProgress = shallowRef<QualityReviewProgress | null>(null)
  let active:
    | {
        id: symbol
        quality: boolean
        original: string
        template: string | null
        budget: number
        text?: string
        version?: string
      }
    | undefined
  let applying = false
  let controller: AbortController | undefined

  const cancel = (restore = true) => {
    const run = active
    if (!run) return
    active = undefined
    controller?.abort()
    options.cancelOptimize()
    options.clearAnalysis()
    if (run.quality)
      qualityProgress.value = {
        ...qualityProgress.value,
        steps: qualityProgress.value?.steps?.map((row) =>
          row.status === 'pending' ? { ...row, status: 'cancelled' } : row,
        ),
        status: 'cancelled',
        score: qualityProgress.value?.bestScore ?? null,
        evaluations: qualityProgress.value?.evaluations ?? 0,
        maxEvaluations: run.budget,
        applied: qualityProgress.value?.applied ?? 0,
      }
    if (restore && qualityProgress.value?.bestVersionId) {
      applying = true
      try {
        options.selectBest?.(qualityProgress.value.bestVersionId)
      } finally {
        applying = false
      }
    }
    busy.value = false
    phase.value = null
  }

  watch(
    [options.input, options.templateId],
    () => {
      if (active) cancel(false)
      else qualityProgress.value = null
    },
    { flush: 'sync' },
  )
  watch(
    [options.output, options.version],
    () => {
      if (applying) return
      if (
        active &&
        phase.value === 'reviewing' &&
        (options.output.value !== active.text || options.version.value !== active.version)
      )
        cancel(false)
      else if (!active) qualityProgress.value = null
    },
    { flush: 'sync' },
  )

  const run = async () => {
    if (busy.value || !options.input.value.trim()) return
    controller = new AbortController()
    const signal = controller.signal
    const id = Symbol('optimize-and-review')
    const original = options.input.value
    const template = options.templateId.value
    const quality = template === PROFESSIONAL_90_TEMPLATE_ID
    const budget = normalizeQualityBudget(options.qualityBudget.value)
    active = { id, quality, original, template, budget }
    const current = () =>
      active?.id === id &&
      options.input.value === original &&
      options.templateId.value === template &&
      (phase.value !== 'reviewing' ||
        (options.output.value === active.text && options.version.value === active.version))
    busy.value = true
    phase.value = 'optimizing'
    qualityProgress.value = null
    options.clearAnalysis()
    try {
      const completed = await options.optimize()
      if (!current()) return
      if (!completed?.trim() || completed !== options.output.value) {
        if (quality)
          qualityProgress.value = {
            status: 'failed',
            score: null,
            evaluations: 0,
            maxEvaluations: budget,
            applied: 0,
          }
        return
      }
      active!.text = completed
      active!.version = options.version.value
      phase.value = 'reviewing'
      if (!quality) {
        try {
          await options.preference.initialize()
        } catch {
          return
        }
        if (!current() || !options.preference.ready.value || !options.preference.enabled.value) return
        await options.evaluate(completed, original)
        return
      }

      const progress = await runProfessionalQualityReview({
        initialText: completed,
        maxEvaluations: budget,
        prepare: options.prepare
          ? async (text, method, sourceVersionId) => {
              if (!current()) return undefined
              const activate = await options.prepare!(text, method, current, sourceVersionId)
              if (!current()) return undefined
              applying = true
              try {
                activate?.()
                active!.version = options.version.value
                active!.text = options.output.value
              } finally {
                applying = false
              }
              if (options.output.value !== text) throw new Error('Candidate changed before assessment')
              return options.version.value
            }
          : undefined,
        revise:
          options.extended?.value && options.revise
            ? (text, result, method, suggestion) => options.revise!(text, result, method, suggestion, signal)
            : undefined,
        applyRevision: (before, after) => {
          if (!current() || options.output.value !== before) return false
          applying = true
          try {
            if (!options.applyRevision?.(before, after)) return false
            active!.text = after
            return true
          } finally {
            applying = false
          }
        },
        evaluate: (text) => (current() ? options.evaluate(text, original) : Promise.resolve(null)),
        isCurrent: current,
        onProgress: (update) => {
          if (current()) qualityProgress.value = update
        },
        apply: (before, after, operation) => {
          if (!current() || options.output.value !== before) return false
          applying = true
          try {
            const changed = options.applyPatch(before, after, operation)
            if (changed && options.output.value === after && active?.id === id) {
              active.text = after
              return true
            }
            return false
          } finally {
            applying = false
          }
        },
      })
      if (current()) {
        if (progress.bestVersionId && options.version.value !== progress.bestVersionId) {
          applying = true
          try {
            options.selectBest?.(progress.bestVersionId)
            active!.version = options.version.value
            active!.text = options.output.value
          } finally {
            applying = false
          }
        }
        qualityProgress.value = progress
        if (progress.applied) await options.saveWorkspace?.()
      }
    } catch {
      if (current() && quality)
        qualityProgress.value = {
          status: 'failed',
          score: null,
          applied: qualityProgress.value?.applied || 0,
          evaluations: qualityProgress.value?.evaluations || 0,
          maxEvaluations: budget,
        }
    } finally {
      if (active?.id === id) {
        active = undefined
        busy.value = false
        phase.value = null
      }
    }
  }

  return { busy, phase, qualityProgress, run, cancel }
}
