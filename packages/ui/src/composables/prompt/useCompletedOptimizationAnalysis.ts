import { onScopeDispose, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { AppServices } from '../../types/services'
import { useToast } from '../ui/useToast'
import { useAutoAnalyzePreference } from './useAutoAnalyzePreference'
import type { UseEvaluationHandlerReturn } from './useEvaluationHandler'

interface CompletionAnalysisOptions {
  services: Ref<AppServices | null>
  prompt: () => string
  /** Read every state value that must still match the completed prompt. */
  dependencies: () => readonly unknown[]
  isBusy: () => boolean
  clearPrevious: () => void
  /** Identifies the active request so a later manual review is never cleared. */
  reviewIdentity: () => unknown
  cancelReview: () => void
  review: () => Promise<void>
}

/** Only an explicit, successful optimization completion can schedule a review. */
export function useCompletedOptimizationAnalysis(options: CompletionAnalysisOptions) {
  const preference = useAutoAnalyzePreference(options.services)
  const toast = useToast()
  const { t } = useI18n()
  let disposed = false
  let run = 0
  let consumed = 0
  let expectedReview: unknown
  let stateEpoch = 0
  let active: { owner: unknown; running: boolean } | null = null

  const cancelOwned = () => {
    const previous = active
    active = null
    if (previous && options.reviewIdentity() === previous.owner) options.cancelReview()
  }

  watch(
    () => [options.prompt(), ...options.dependencies()],
    () => {
      ++stateEpoch
      cancelOwned()
    },
    { flush: 'sync' },
  )
  watch(
    () => preference.enabled.value,
    (value) => {
      if (!value) {
        ++stateEpoch
        if (active?.running) cancelOwned()
      }
    },
    { flush: 'sync' },
  )

  onScopeDispose(() => {
    disposed = true
    ++run
    if (active?.running) cancelOwned()
    active = null
  })

  const begin = () => {
    cancelOwned()
    options.clearPrevious()
    expectedReview = options.reviewIdentity()
    return ++run
  }

  const complete = async (ticket: number, completedPrompt: string | null | undefined) => {
    if (
      disposed ||
      ticket !== run ||
      ticket === consumed ||
      !completedPrompt?.trim() ||
      completedPrompt !== options.prompt() ||
      options.reviewIdentity() !== expectedReview
    )
      return
    consumed = ticket
    const epoch = stateEpoch
    try {
      await preference.initialize()
    } catch {
      if (!disposed && ticket === run && epoch === stateEpoch) toast.warning(t('autoAnalyze.unavailable'))
      return
    }
    if (
      disposed ||
      ticket !== run ||
      epoch !== stateEpoch ||
      completedPrompt !== options.prompt() ||
      !preference.ready.value ||
      !preference.enabled.value ||
      options.isBusy() ||
      options.reviewIdentity() !== expectedReview
    )
      return

    const current = { owner: options.reviewIdentity(), running: true }
    active = current
    try {
      // The request owner is registered synchronously before the first network await.
      const pending = options.review()
      current.owner = options.reviewIdentity()
      await pending
    } catch {
      if (!disposed && ticket === run && epoch === stateEpoch) toast.warning(t('autoAnalyze.unavailable'))
    } finally {
      current.running = false
    }
  }

  return { begin, complete }
}

/** Standard text/image workspace review, with the same target builder as manual analysis. */
export function useWorkspaceCompletedAnalysis(
  services: Ref<AppServices | null>,
  handler: UseEvaluationHandlerReturn,
  prompt: () => string,
  dependencies: () => readonly unknown[],
) {
  const evaluation = handler.evaluation
  const clearPrompt = () => {
    evaluation.clearResult('prompt-only')
    evaluation.clearResult('prompt-iterate')
  }

  return useCompletedOptimizationAnalysis({
    services,
    prompt,
    dependencies,
    isBusy: () => evaluation.isAnyEvaluating.value,
    clearPrevious: clearPrompt,
    reviewIdentity: () => evaluation.state['prompt-only'].outputRecord,
    cancelReview: () => evaluation.clearResult('prompt-only'),
    review: () => handler.handleEvaluate('prompt-only', { openPanel: false }),
  })
}
