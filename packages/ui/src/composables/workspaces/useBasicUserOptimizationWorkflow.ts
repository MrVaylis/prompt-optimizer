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
  logic: ReturnType<typeof useBasicWorkspaceLogic>
  evaluation: UseEvaluationReturn
  services: Ref<AppServices | null>
  isCompact: Readonly<Ref<boolean>>
  promptPanelRef: Readonly<Ref<{
    recordTextReplacement?: (before: string, after: string, operations?: readonly PatchOperation[]) => void
    confirmDiscardChanges?: () => Promise<boolean>
  } | null>>
  saveWorkspace: () => Promise<unknown>
}

export function useBasicUserOptimizationWorkflow({ logic, evaluation, services, isCompact, promptPanelRef, saveWorkspace }: Options) {
  const { t } = useI18n()
  const toast = useToast()
  const preference = useAutoAnalyzePreference(services)
  const qualityBudget = ref(PROFESSIONAL_DEFAULT_EVALUATIONS)
  const optimizationReview = useBasicOptimizationReview({
    input: logic.prompt,
    output: logic.optimizedPrompt,
    version: logic.currentVersionId,
    templateId: logic.selectedTemplateId,
    qualityBudget,
    optimize: logic.handleOptimize,
    cancelOptimize: logic.cancelOptimize,
    clearAnalysis: () => {
      evaluation.clearResult('prompt-only')
      evaluation.clearResult('prompt-iterate')
    },
    preference,
    evaluate: async (text, original) => {
      let result: EvaluationResponse | null = null
      await evaluation.evaluatePromptOnly({
        target: { workspacePrompt: text, ...(original === text ? {} : { referencePrompt: original }) },
        openPanel: false,
        onResult: completed => { result = completed },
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
        if (await saveWorkspace() === false) toast.warning(t('toast.warning.saveHistoryFailed'))
      } catch {
        toast.warning(t('toast.warning.saveHistoryFailed'))
      }
    },
  })
  const optimizationReviewMessage = computed(() => {
    const progress = optimizationReview.qualityProgress.value
    if (!progress) {
      return optimizationReview.phase.value === 'optimizing'
        ? t('qualityReview.optimizing') : t('qualityReview.autoAnalyzing')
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
    if (isCompact.value && promptPanelRef.value?.confirmDiscardChanges && !(await promptPanelRef.value.confirmDiscardChanges())) return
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
    qualityBudget, optimizationReview, optimizationReviewMessage, handleOptimizeSafely,
    handleSwitchVersionSafely, handleSwitchToV0Safely, handleIterate,
  }
}
