import { computed, onScopeDispose, shallowRef, triggerRef, watch, type Ref } from 'vue'
import { useEvaluation, type UseEvaluationOptions } from './useEvaluation'
import type { AppServices } from '../../types/services'
import { ORIGINAL_REVIEW_LIMIT, type OriginalReview } from '../../utils/original-review'

export type OriginalTarget = { chain: string; source: string }
const equal = (a: OriginalTarget | undefined, b: OriginalTarget) =>
  a?.source === b.source && a.chain === b.chain

/** The original and the optimized output must never share a transport or an evaluation slot. */
export function useBasicOriginalReview(options: {
  services: Ref<AppServices | null>
  source: Readonly<Ref<string>>
  workspaceId: Readonly<Ref<string>>
  chain: Readonly<Ref<string>>
  chainSource: Readonly<Ref<string>>
  records: Ref<OriginalReview[]>
  save: () => Promise<unknown>
  model: UseEvaluationOptions['evaluationModelKey']
  reviewerSnapshot: () => string
  resolveModel?: UseEvaluationOptions['resolveEvaluationModelKey']
}) {
  type Ticket = { target: OriginalTarget; workspace: string; optimization: boolean }
  const ticket = shallowRef<Ticket>()
  const opened = shallowRef<OriginalTarget>()
  const authorTarget = computed<OriginalTarget>(() => ({
    source: options.source.value,
    chain: options.source.value === options.chainSource.value ? options.chain.value : '',
  }))
  const versionZero = computed<OriginalTarget>(() => ({
    chain: options.chain.value,
    source: options.chainSource.value,
  }))
  let completedRun: string | undefined
  const cache = (entry: OriginalReview) => {
    options.records.value = [...options.records.value.filter((x) => !equal(x, entry)), entry].slice(
      -ORIGINAL_REVIEW_LIMIT,
    )
  }
  const evaluation = useEvaluation(options.services, {
    evaluationModelKey: options.model,
    resolveEvaluationModelKey: options.resolveModel,
    functionMode: computed(() => 'basic'),
    subMode: computed(() => 'user'),
    captureAssessment: () => {
      const current = ticket.value!
      return {
        versionId: 'v0',
        origin: current.target.source,
        save: async (source, assessment) => {
          if (
            current !== ticket.value ||
            current.workspace !== options.workspaceId.value ||
            source !== current.target.source
          )
            return
          completedRun = assessment.runId
          cache({ ...current.target, assessment })
          await options.save()
        },
      }
    },
  })
  const live = evaluation.state['prompt-only']
  const matchesActive = (target: OriginalTarget) => equal(ticket.value?.target, target)
  const find = (target: OriginalTarget) => options.records.value.find((entry) => equal(entry, target))
  const view = (target: OriginalTarget, allowStale = false) => {
    const exact = find(target)
    // An edited draft may show its preceding rating, explicitly marked as stale. Never look beyond this chain.
    const previous =
      allowStale && !exact && target.source.trim()
        ? [...options.records.value]
            .reverse()
            .find((x) => x.chain === target.chain || (!target.chain && x.chain === options.chain.value))
        : undefined
    const active = matchesActive(target)
    const result = (active && live.result) || (exact ?? previous)?.assessment.result || null
    return {
      result,
      stale: !!previous && !exact && !(active && live.result),
      loading: active && live.isEvaluating,
      error: active ? live.error : null,
      output: active ? live.outputRecord : undefined,
      stream: active ? live.streamContent : '',
    }
  }
  const reset = () => {
    evaluation.clearResult('prompt-only')
    ticket.value = undefined
    opened.value = undefined
  }
  const start = (target: OriginalTarget, opts: { optimization?: boolean; focus?: string } = {}) => {
    if (!target.source.trim()) return
    if (matchesActive(target) && live.isEvaluating) {
      if (opts.optimization && ticket.value) ticket.value.optimization = true
      return
    }
    evaluation.clearResult('prompt-only')
    completedRun = undefined
    ticket.value = {
      target: { ...target },
      workspace: options.workspaceId.value,
      optimization: !!opts.optimization,
    }
    void evaluation.evaluatePromptOnly({
      target: { workspacePrompt: target.source },
      evaluationModelKey: options.reviewerSnapshot(),
      focus: opts.focus,
      openPanel: false,
    })
  }
  // The actual chain ID only exists after successful authoring. Adopt just the matching
  // dispatch, whether the author or reviewer completed first. A failed author leaves a draft rating.
  const attachChain = (chain: string, source: string) => {
    const current = ticket.value
    if (
      !current?.optimization ||
      current.workspace !== options.workspaceId.value ||
      current.target.source !== source
    )
      return
    const old = current.target
    const item = find(old)
    current.target = { chain, source }
    triggerRef(ticket)
    if (opened.value && equal(opened.value, old)) opened.value = current.target
    if (item && item.assessment.runId === completedRun) {
      options.records.value = options.records.value.filter((x) => !equal(x, old))
      cache({ ...item, chain })
      void options.save()
    }
  }
  const afterAuthorDispatch = (source: string) => {
    start({ chain: '', source }, { optimization: true })
    const captured = ticket.value
    return (chain: string) => {
      if (captured === ticket.value) attachChain(chain, source)
    }
  }
  const open = (target: OriginalTarget) => {
    opened.value = { ...target }
  }
  const close = () => {
    opened.value = undefined
  }
  const clear = (target: OriginalTarget) => {
    if (matchesActive(target)) reset()
    options.records.value = options.records.value.filter((x) => !equal(x, target))
    void options.save()
    close()
  }
  watch(options.source, reset, { flush: 'sync' })
  watch(options.workspaceId, reset, { flush: 'sync' })
  onScopeDispose(reset)
  return {
    authorTarget,
    versionZero,
    view,
    opened,
    open,
    close,
    clear,
    start,
    attachChain,
    afterAuthorDispatch,
    isBusy: evaluation.isEvaluatingPromptOnly,
  }
}
