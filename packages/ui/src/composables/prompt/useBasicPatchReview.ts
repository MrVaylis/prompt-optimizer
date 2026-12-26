import { computed, inject, provide, shallowRef, watch, type InjectionKey, type Ref } from 'vue'
import { applyPatchOperationsToText, type PatchOperation } from '@prompt-optimizer/core'
import type { UseEvaluationReturn } from './useEvaluation'
import type { useBasicWorkspaceLogic } from '../workspaces/useBasicWorkspaceLogic'
import { useI18n } from 'vue-i18n'
import { useToast } from '../ui/useToast'

const kinds = ['prompt-only', 'prompt-iterate'] as const
type PromptKind = typeof kinds[number]
const key: InjectionKey<Readonly<Ref<{ type: PromptKind; operations: readonly PatchOperation[] } | undefined>>> = Symbol('previous basic prompt diagnosis')
export function usePreviousDiagnosis() { return inject(key, computed(() => undefined)) }
const equal = (a: PatchOperation, b: PatchOperation) => a.op === b.op && a.oldText === b.oldText &&
  a.newText === b.newText && a.occurrence === b.occurrence

// Only carry exact, nonoverlapping operations. If occurrence numbering changed,
// never silently retarget a replacement to a different identical fragment.
export function remainingCompatible(before: string, operation: PatchOperation, operations: readonly PatchOperation[]) {
  const change = applyPatchOperationsToText(before, operation)
  if (!change.ok || !change.report.range) return []
  const { from, to } = change.report.range
  const delta = change.text.length - before.length
  return operations.filter(op => {
    if (equal(op, operation)) return false
    const prior = applyPatchOperationsToText(before, op), next = applyPatchOperationsToText(change.text, op)
    if (!prior.ok || !next.ok || !prior.report.range || !next.report.range) return false
    const range = prior.report.range, after = next.report.range
    return (range.to <= from && after.from === range.from && after.to === range.to) ||
      (range.from >= to && after.from === range.from + delta && after.to === range.to + delta)
  })
}

export function useBasicPatchReview(logic: ReturnType<typeof useBasicWorkspaceLogic>, evaluation: UseEvaluationReturn,
  panel: Readonly<Ref<{ recordTextReplacement?: (before: string, after: string, operations?: readonly PatchOperation[]) => void } | null>>,
  blocked: () => boolean = () => false) {
  const { t } = useI18n(), toast = useToast()
  const snapshot = () => [logic.prompt.value, logic.currentVersionId.value, logic.optimizedPrompt.value] as const
  const carry = shallowRef<{ scope: ReturnType<typeof snapshot>; type: typeof kinds[number]; operations: PatchOperation[] }>()
  provide(key, carry)
  watch(snapshot, scope => {
    if (carry.value && scope.some((part, i) => part !== carry.value!.scope[i])) carry.value = undefined
  }, { flush: 'sync' })
  watch(() => kinds.some(kind => evaluation.state[kind].isEvaluating), running => {
    if (running) carry.value = undefined
  }, { flush: 'sync' })
  const apply = ({ operation }: { operation: PatchOperation }) => {
    if (blocked() || !operation) return
    const before = logic.optimizedPrompt.value
    const change = applyPatchOperationsToText(before, operation)
    if (!change.ok) { toast.warning(t('toast.warning.patchApplyFailed')); return }
    const source = kinds.find(kind => evaluation.state[kind].result?.patchPlan?.some(op => equal(op, operation)))
    const prior = source ? { type: source, operations: evaluation.state[source].result!.patchPlan }
      : carry.value?.operations.some(op => equal(op, operation)) ? carry.value : undefined
    const operations = prior ? remainingCompatible(before, operation, prior.operations) : []
    const active = evaluation.state.activeDetail
    const keepOpen = evaluation.isPanelVisible.value && (!active || kinds.some(kind => active.type === kind))
    panel.value?.recordTextReplacement?.(before, change.text, [operation])
    logic.optimizedPrompt.value = change.text
    if (prior) {
      carry.value = { type: prior.type, scope: snapshot(), operations }
      if (keepOpen) evaluation.showDetail(prior.type)
    }
    toast.success(t('evaluation.diagnose.applyFix'))
  }
  return { apply }
}
