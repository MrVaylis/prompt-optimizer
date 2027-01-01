import { computed, inject, provide, shallowRef, toRaw, watch, type InjectionKey, type Ref } from 'vue'
import {
  applyPatchOperationsToText,
  diagnosticPatchKey,
  uniqueDiagnosticPatches,
  type EvaluationResponse,
  type PatchOperation,
} from '@prompt-optimizer/core'
import type { UseEvaluationReturn } from './useEvaluation'
import type { useBasicWorkspaceLogic } from '../workspaces/useBasicWorkspaceLogic'
import { useI18n } from 'vue-i18n'
import { useToast } from '../ui/useToast'

const kinds = ['prompt-only', 'prompt-iterate'] as const
type PromptKind = (typeof kinds)[number]
export interface PreviousDiagnosis {
  type: PromptKind
  operations: readonly PatchOperation[]
  result: EvaluationResponse
}
const key: InjectionKey<Readonly<Ref<PreviousDiagnosis | undefined>>> = Symbol('previous basic prompt diagnosis')
export function usePreviousDiagnosis() {
  return inject(
    key,
    computed(() => undefined),
  )
}
const sameInstance = (a: PatchOperation, b: PatchOperation) => toRaw(a) === toRaw(b)

function sameAssessment(left: EvaluationResponse, right: EvaluationResponse): boolean {
  if (toRaw(left) === toRaw(right)) return true
  return (
    left.metadata?.timestamp !== undefined &&
    left.metadata.timestamp === right.metadata?.timestamp &&
    left.metadata.model === right.metadata?.model &&
    JSON.stringify(toRaw(left)) === JSON.stringify(toRaw(right))
  )
}

// Rebase by the original exact range, never by blindly reusing an occurrence
// number. A sibling occurrence survives if its original span was not touched.
export function remainingCompatible(
  before: string,
  operation: PatchOperation,
  operations: readonly PatchOperation[],
) {
  const change = applyPatchOperationsToText(before, operation)
  if (!change.ok || !change.report.range) return []
  const { from, to } = change.report.range
  const delta = change.text.length - before.length
  return uniqueDiagnosticPatches(
    operations.flatMap((op) => {
      const prior = applyPatchOperationsToText(before, op)
      const range = prior.report.range
      if (!prior.ok || !range) return []
      const expected = range.to <= from ? range.from : range.from >= to ? range.from + delta : -1
      if (expected < 0 || !op.oldText) return []

      let occurrence = 1,
        position = change.text.indexOf(op.oldText)
      while (position >= 0 && position < expected) {
        position = change.text.indexOf(op.oldText, position + 1)
        occurrence++
      }
      if (position !== expected) return []
      // A changed occurrence gets a new identity, so an event queued for the
      // earlier applied card can never be interpreted as this surviving card.
      const rebased = occurrence === (op.occurrence ?? 1) ? op : { ...op, occurrence }
      const verified = applyPatchOperationsToText(change.text, rebased)
      return verified.ok &&
        verified.report.range?.from === expected &&
        verified.report.range.to === expected + op.oldText.length
        ? [rebased]
        : []
    }),
  )
}

export function useBasicPatchReview(
  logic: ReturnType<typeof useBasicWorkspaceLogic>,
  evaluation: UseEvaluationReturn,
  panel: Readonly<
    Ref<{
      recordTextReplacement?: (before: string, after: string, operations?: readonly PatchOperation[]) => void
      isPatchApplied?: (operation: PatchOperation) => boolean
    } | null>
  >,
  blocked: () => boolean = () => false,
  context?: {
    previous?: Readonly<Ref<PreviousDiagnosis | undefined>>
    workspace?: () => string
  },
) {
  const { t } = useI18n(),
    toast = useToast()
  const snapshot = () =>
    [logic.prompt.value, logic.currentVersionId.value, logic.optimizedPrompt.value, context?.workspace?.()] as const
  const carry = shallowRef<PreviousDiagnosis & { scope: ReturnType<typeof snapshot> }>()
  provide(key, computed(() => carry.value ?? context?.previous?.value))
  watch(
    snapshot,
    (scope) => {
      const previous = carry.value
      if (!previous) return
      if (scope[1] !== previous.scope[1] || scope[3] !== previous.scope[3]) {
        carry.value = undefined
      } else if (scope[0] !== previous.scope[0] || scope[2] !== previous.scope[2]) {
        // Undo, redo or an independent text edit does not produce a new score.
        // Old patch coordinates cannot safely follow arbitrary edits; keep only
        // the previous assessment until a new analysis supplies fresh actions.
        carry.value = { ...previous, scope, operations: [] }
      }
    },
    { flush: 'sync' },
  )
  watch(
    () => kinds.map((kind) => evaluation.state[kind].result),
    (results, old) => {
      // Undo can restore the same immutable assessment from version history.
      // Keep that receipt for redo; only a genuinely new evaluation supersedes it.
      const previous = carry.value
      if (
        previous &&
        results.some(
          (result, index) =>
            result && result !== old[index] && (kinds[index] !== previous.type || !sameAssessment(previous.result, result)),
        )
      ) {
        carry.value = undefined
      }
    },
    { flush: 'sync' },
  )
  const apply = ({ operation }: { operation: PatchOperation }) => {
    if (blocked() || !operation || kinds.some((kind) => evaluation.state[kind].isEvaluating)) return
    const source = kinds.find((kind) =>
      evaluation.state[kind].result?.patchPlan?.some((op) => sameInstance(op, operation)),
    )
    const prior = source
      ? {
          type: source,
          operations: evaluation.state[source].result!.patchPlan,
          result: evaluation.state[source].result!,
        }
      : carry.value?.operations.some((op) => sameInstance(op, operation))
        ? carry.value
        : undefined
    const other = [evaluation.state.compare, ...Object.values(evaluation.state.result)]
      .map((state) => state.result?.patchPlan ?? [])
      .find((plan) => plan.some((op) => sameInstance(op, operation)))
    const plan = prior?.operations ?? other
    // Events can arrive from an already removed card, even when its oldText
    // still exists elsewhere. Only the current receipt's actual object may
    // initiate an edit; matching text alone is never permission to retarget.
    if (
      !plan ||
      plan.some(
        (op) => diagnosticPatchKey(op) === diagnosticPatchKey(operation) && panel.value?.isPatchApplied?.(op),
      )
    )
      return
    const before = logic.optimizedPrompt.value
    const change = applyPatchOperationsToText(before, operation)
    if (!change.ok) {
      toast.warning(t('toast.warning.patchApplyFailed'))
      return
    }
    const operations = prior ? remainingCompatible(before, operation, prior.operations) : []
    const active = evaluation.state.activeDetail
    const keepOpen =
      evaluation.isPanelVisible.value && (!active || kinds.some((kind) => active.type === kind))
    panel.value?.recordTextReplacement?.(before, change.text, [operation])
    logic.optimizedPrompt.value = change.text
    if (prior) {
      carry.value = { type: prior.type, scope: snapshot(), operations, result: prior.result }
      if (keepOpen) evaluation.showDetail(prior.type)
    }
    toast.success(t('evaluation.diagnose.applyFix'))
  }
  return {
    apply,
    clear: () => {
      carry.value = undefined
    },
  }
}
