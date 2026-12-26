import { ref, shallowRef, watch, type Ref } from 'vue'
import { PROFESSIONAL_90_TEMPLATE_ID, type EvaluationResponse, type PatchOperation } from '@prompt-optimizer/core'
import { normalizeQualityBudget, runProfessionalQualityReview, type QualityReviewProgress } from './professionalQualityReview'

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
  saveWorkspace?: () => Promise<unknown>
}

export function useBasicOptimizationReview(options: BasicOptimizationReviewOptions) {
  const phase = ref<'optimizing' | 'reviewing' | null>(null)
  const busy = ref(false)
  const qualityProgress = shallowRef<QualityReviewProgress | null>(null)
  let active: { id: symbol; quality: boolean; original: string; template: string | null; budget: number; text?: string; version?: string } | undefined
  let applying = false

  const cancel = () => {
    const run = active
    if (!run) return
    active = undefined
    options.cancelOptimize()
    options.clearAnalysis()
    if (run.quality) qualityProgress.value = {
      status: 'cancelled',
      score: null,
      evaluations: qualityProgress.value?.evaluations ?? 0,
      maxEvaluations: run.budget,
      applied: qualityProgress.value?.applied ?? 0,
    }
    busy.value = false
    phase.value = null
  }

  watch([options.input, options.templateId], () => {
    if (active) cancel()
    else qualityProgress.value = null
  }, { flush: 'sync' })
  watch([options.output, options.version], () => {
    if (applying) return
    if (active && phase.value === 'reviewing'
        && (options.output.value !== active.text || options.version.value !== active.version)) cancel()
    else if (!active) qualityProgress.value = null
  }, { flush: 'sync' })

  const run = async () => {
    if (busy.value || !options.input.value.trim()) return
    const id = Symbol('optimize-and-review')
    const original = options.input.value
    const template = options.templateId.value
    const quality = template === PROFESSIONAL_90_TEMPLATE_ID
    const budget = normalizeQualityBudget(options.qualityBudget.value)
    active = { id, quality, original, template, budget }
    const current = () => active?.id === id && options.input.value === original
      && options.templateId.value === template
      && (phase.value !== 'reviewing' || (options.output.value === active.text && options.version.value === active.version))
    busy.value = true
    phase.value = 'optimizing'
    qualityProgress.value = null
    options.clearAnalysis()
    try {
      const completed = await options.optimize()
      if (!current()) return
      if (!completed?.trim() || completed !== options.output.value) {
        if (quality) qualityProgress.value = { status: 'failed', score: null, evaluations: 0, maxEvaluations: budget, applied: 0 }
        return
      }
      active!.text = completed
      active!.version = options.version.value
      phase.value = 'reviewing'
      if (!quality) {
        try {
          await options.preference.initialize()
        } catch { return }
        if (!current() || !options.preference.ready.value || !options.preference.enabled.value) return
        await options.evaluate(completed, original)
        return
      }

      const progress = await runProfessionalQualityReview({
        initialText: completed,
        maxEvaluations: budget,
        evaluate: text => current() ? options.evaluate(text, original) : Promise.resolve(null),
        isCurrent: current,
        onProgress: update => { if (current()) qualityProgress.value = update },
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
        qualityProgress.value = progress
        if (progress.applied) await options.saveWorkspace?.()
      }
    } catch {
      if (current() && quality) qualityProgress.value = {
        status: 'failed', score: null,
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
