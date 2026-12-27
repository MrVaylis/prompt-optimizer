import { computed, ref, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToast } from '../ui/useToast'
import type { EvaluationResponse, PatchOperation } from '@prompt-optimizer/core'
import type { AppServices } from '../../types/services'
import type { UseEvaluationReturn } from '../prompt/useEvaluation'
import { useAutoAnalyzePreference } from '../prompt/useAutoAnalyzePreference'
import { useBasicOptimizationReview } from '../prompt/useBasicOptimizationReview'
import { PROFESSIONAL_DEFAULT_EVALUATIONS } from '../prompt/professionalQualityReview'
import type { useBasicWorkspaceLogic } from './useBasicWorkspaceLogic'
import type { IteratePayload } from '../../types/workspace'

interface Options {
  reviewer: Readonly<Ref<string>>
  logic: ReturnType<typeof useBasicWorkspaceLogic>
  evaluation: UseEvaluationReturn
  services: Ref<AppServices | null>
  isCompact: Readonly<Ref<boolean>>
  promptPanelRef: Readonly<
    Ref<{
      recordTextReplacement?: (before: string, after: string, operations?: readonly PatchOperation[]) => void
      confirmDiscardChanges?: () => Promise<boolean>
    } | null>
  >
  saveWorkspace: () => Promise<unknown>
}

export function useBasicUserOptimizationWorkflow({
  reviewer,
  logic,
  evaluation,
  services,
  isCompact,
  promptPanelRef,
  saveWorkspace,
}: Options) {
  const { t } = useI18n()
  const toast = useToast()
  const preference = useAutoAnalyzePreference(services)
  const qualityBudget = ref(PROFESSIONAL_DEFAULT_EVALUATIONS)
  const extended = ref(false)
  // Snapshot both role keys for the whole run, including delayed reviews and 90+ iterations.
  let authorAtStart = ''
  let reviewerAtStart = ''
  const optimizationReview = useBasicOptimizationReview({
    input: logic.prompt,
    output: logic.optimizedPrompt,
    version: logic.currentVersionId,
    templateId: logic.selectedTemplateId,
    qualityBudget,
    extended,
    prepare: async (text, method, current, sourceVersionId) => {
      const currentVersion = logic.currentVersions.value.find((v) => v.id === logic.currentVersionId.value)
      if (currentVersion?.optimizedPrompt === text) return null
      const history = services.value?.historyManager
      const chainId = logic.currentChainId.value
      if (!history || !chainId || !current()) throw new Error('Missing history chain')
      const chain = await history.addIteration({
        chainId,
        previousId: sourceVersionId || currentVersion?.id,
        originalPrompt: logic.prompt.value,
        optimizedPrompt: text,
        modelKey: method === 'patch' ? '' : authorAtStart,
        templateId: method === 'patch' ? '' : logic.selectedIterateTemplateId.value || '',
        iterationNote: t('qualityReview.method.' + method),
        metadata: { functionMode: 'basic', optimizationMode: 'user', qualityMethod: method, sourceVersionId },
      })
      if (!current()) return null
      return () => {
        logic.currentVersions.value = chain.versions
        logic.handleSwitchVersion(chain.currentRecord)
        window.dispatchEvent(new CustomEvent('prompt-optimizer:history-refresh'))
      }
    },
    selectBest: (id) => {
      const version = logic.currentVersions.value.find((v) => v.id === id)
      if (version) logic.handleSwitchVersion(version)
    },
    revise: async (text, result, method, suggestion, signal) => {
      const service = services.value?.promptService
      if (!service || !logic.selectedIterateTemplateId.value)
        throw new Error('Iteration template unavailable')
      let revised = '',
        complete = false
      const request =
        t(method === 'targeted' ? 'qualityReview.targetInstruction' : 'qualityReview.rewriteInstruction') +
        '\n' +
        [suggestion, ...(method === 'rewrite' ? result.improvements : [])].filter(Boolean).join('\n')
      await service.iteratePromptStream(
        logic.prompt.value,
        text,
        request,
        authorAtStart,
        {
          signal,
          onToken: (token) => {
            if (!signal.aborted) revised += token
          },
          onComplete: () => {
            complete = true
          },
          onError: (error) => {
            throw error
          },
        },
        logic.selectedIterateTemplateId.value,
      )
      if (!signal.aborted && !complete) throw new Error('Incomplete revision stream')
      return signal.aborted ? null : revised
    },
    applyRevision: (before, after) => {
      if (logic.optimizedPrompt.value !== before) return false
      promptPanelRef.value?.recordTextReplacement?.(before, after)
      logic.optimizedPrompt.value = after
      logic.optimizedReasoning.value = ''
      return true
    },
    optimize: () => {
      authorAtStart = logic.selectedOptimizeModelKey.value
      reviewerAtStart = reviewer.value
      return logic.handleOptimize()
    },
    cancelOptimize: logic.cancelOptimize,
    clearAnalysis: () => {
      evaluation.clearResult('prompt-only')
      evaluation.clearResult('prompt-iterate')
    },
    preference,
    evaluate: async (text, original) => {
      let result: EvaluationResponse | null = null
      await evaluation.evaluatePromptOnly({
        evaluationModelKey: reviewerAtStart,
        target: { workspacePrompt: text, ...(original === text ? {} : { referencePrompt: original }) },
        openPanel: false,
        onResult: (completed) => {
          result = completed
        },
      })
      return result
    },
    applyPatch: (before, after, operation) => {
      const panel = promptPanelRef.value
      if (logic.optimizedPrompt.value !== before || !panel?.recordTextReplacement) return false
      panel.recordTextReplacement(before, after, [operation])
      logic.optimizedPrompt.value = after
      logic.optimizedReasoning.value = ''
      return logic.optimizedPrompt.value === after
    },
    saveWorkspace: async () => {
      // A local persistence warning must not invalidate an actual evaluation score.
      try {
        if ((await saveWorkspace()) === false) toast.warning(t('toast.warning.saveHistoryFailed'))
      } catch {
        toast.warning(t('toast.warning.saveHistoryFailed'))
      }
    },
  })
  const optimizationReviewMessage = computed(() => {
    const progress = optimizationReview.qualityProgress.value
    if (!progress) {
      return optimizationReview.phase.value === 'optimizing'
        ? t('qualityReview.optimizing')
        : t('qualityReview.autoAnalyzing')
    }
    return t(`qualityReview.status.${progress.status}`, {
      score: progress.score ?? '—',
      evaluations: progress.evaluations,
      max: progress.maxEvaluations,
      applied: progress.applied,
    })
  })
  const handleOptimizeSafely = async () => {
    if (optimizationReview.busy.value) return
    if (
      isCompact.value &&
      promptPanelRef.value?.confirmDiscardChanges &&
      !(await promptPanelRef.value.confirmDiscardChanges())
    )
      return
    await optimizationReview.run()
  }
  const handleSwitchVersionSafely = (version: Parameters<typeof logic.handleSwitchVersion>[0]) => {
    optimizationReview.cancel()
    logic.handleSwitchVersion(version)
  }
  const handleSwitchToV0Safely = (version: Parameters<typeof logic.handleSwitchToV0>[0]) => {
    optimizationReview.cancel()
    logic.handleSwitchToV0(version)
  }
  const handleIterate = (payload: IteratePayload) => {
    optimizationReview.cancel()
    logic.handleIterate(payload)
  }
  return {
    extended,
    qualityBudget,
    optimizationReview,
    optimizationReviewMessage,
    handleOptimizeSafely,
    handleSwitchVersionSafely,
    handleSwitchToV0Safely,
    handleIterate,
  }
}
