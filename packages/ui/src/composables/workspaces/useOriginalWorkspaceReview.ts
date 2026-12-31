import { computed, toRef, watch } from 'vue'
import { useBasicOriginalReview } from '../prompt/useBasicOriginalReview'
import type { useEvaluation } from '../prompt/useEvaluation'
import type { useBasicWorkspaceLogic } from './useBasicWorkspaceLogic'
import type { useBasicUserSession } from '../../stores/session/useBasicUserSession'
import { serverWorkspaces } from '../../stores/session/serverWorkspaces'

type OriginalOptions = Parameters<typeof useBasicOriginalReview>[0]
type WorkspaceBindings = Pick<OriginalOptions, 'services' | 'model' | 'resolveModel' | 'reviewerSnapshot' | 'patchBlocked'> & {
  session: ReturnType<typeof useBasicUserSession>
  logic: Pick<ReturnType<typeof useBasicWorkspaceLogic>, 'currentVersions' | 'isOptimizing' | 'optimizedPrompt' | 'handleAnalyze'>
  evaluation: Pick<ReturnType<typeof useEvaluation>, 'closePanel' | 'isPanelVisible'>
}

/** Bind the source-only review lane to the Basic User workspace and its two score entry points. */
export function useOriginalWorkspaceReview({
  services, session, logic, evaluation, model, resolveModel, reviewerSnapshot, patchBlocked,
}: WorkspaceBindings) {
  const originalReview = useBasicOriginalReview({
    services,
    source: toRef(session, 'prompt'),
    updateDraft: session.updatePrompt,
    patchBlocked,
    workspaceId: serverWorkspaces.active,
    chain: toRef(session, 'chainId'),
    chainSource: computed(() => logic.currentVersions.value[0]?.originalPrompt ?? ''),
    records: toRef(session, 'originalReviews'),
    save: session.saveSession,
    model,
    resolveModel,
    reviewerSnapshot,
  })
  const showOriginalInWorkspace = computed(() => {
    const first = logic.currentVersions.value[0]
    return (
      !!first &&
      (!session.versionId || first.version === 0) &&
      !logic.isOptimizing.value &&
      logic.optimizedPrompt.value === first.originalPrompt
    )
  })

  const handleAnalyze = () => {
    const target = originalReview.authorTarget.value
    if (!target.source.trim()) return
    // Preserve the initial manual V0 workspace without replacing an existing optimized version.
    if (!logic.optimizedPrompt.value && !logic.isOptimizing.value) logic.handleAnalyze()
    originalReview.start(target)
    originalReview.open(target, true)
  }

  watch(originalReview.opened, (target) => {
    if (target) evaluation.closePanel()
  })
  watch(evaluation.isPanelVisible, (show) => {
    if (show) originalReview.close()
  })

  return { originalReview, showOriginalInWorkspace, handleAnalyze }
}
