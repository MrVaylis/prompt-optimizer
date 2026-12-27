import { describe, it, expect, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import type { EvaluationRequest, EvaluationResponse } from '@prompt-optimizer/core'
import type { AppServices } from '../../../src/types/services'
import { useBasicOriginalReview } from '../../../src/composables/prompt/useBasicOriginalReview'
import { useEvaluation } from '../../../src/composables/prompt/useEvaluation'
import { restoreOriginalReviews, type OriginalReview } from '../../../src/utils/original-review'

vi.mock('vue-i18n', async (original) => ({
  ...(await original<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key, locale: ref('ru') }),
}))

function make(records = ref<OriginalReview[]>([])) {
  const calls: { req: EvaluationRequest; finish: (score: number) => void; signal: AbortSignal }[] = []
  const services = ref({
    modelManager: { getAllModels: async () => [] },
    preferenceService: { get: async (_key: string, value: unknown) => value, set: async () => {} },
    evaluationService: {
      evaluateStream: (
        req: EvaluationRequest,
        cb: { signal: AbortSignal; onComplete: (r: EvaluationResponse) => void },
      ) =>
        new Promise<void>((resolve) =>
          calls.push({
            req,
            signal: cb.signal,
            finish: (n) => {
              cb.onComplete({
                type: 'prompt-only',
                score: { overall: n, dimensions: [] },
                summary: req.target.workspacePrompt,
                improvements: [],
                patchPlan: [],
              } as EvaluationResponse)
              resolve()
            },
          }),
        ),
    },
  } as unknown as AppServices)
  const chain = ref(''),
    source = ref('  exact\nsource  '),
    first = ref(''),
    realm = ref('session1')
  const reviewer = ref('fixture-high'),
    scope = effectScope(),
    save = vi.fn(async () => true)
  const review = scope.run(() =>
    useBasicOriginalReview({
      services,
      source,
      chain,
      chainSource: first,
      workspaceId: realm,
      records,
      save,
      model: reviewer,
      reviewerSnapshot: () => reviewer.value,
    }),
  )!
  const output = scope.run(() =>
    useEvaluation(services, { functionMode: ref('basic'), subMode: ref('user') }),
  )!
  const start = () => review.start({ chain: '', source: source.value }, { optimization: true })
  const bind = () => {
    first.value = source.value
    chain.value = 'chain-A'
    review.attachChain(chain.value, source.value)
  }
  return { calls, records, scope, source, first, realm, chain, review, output, start, bind, reviewer, save }
}

describe('Basic original review: real evaluation controller with delayed transports', () => {
  it.each([true, false])(
    'stores the source under V0 independent of output and completion order (%s)',
    async (originalFinishesFirst) => {
      const f = make()
      f.start()
      f.review.start(f.review.authorTarget.value)
      f.reviewer.value = 'changed-after-dispatch'
      await flushPromises()
      expect(f.calls).toHaveLength(1)
      expect(f.calls[0].req.target.workspacePrompt).toBe(f.source.value)
      expect(f.calls[0].req.evaluationModelKey).toBe('fixture-high')
      expect(f.review.view(f.review.authorTarget.value).loading).toBe(true)
      if (originalFinishesFirst) {
        f.calls[0].finish(63)
        await flushPromises()
      }
      f.bind()
      const result = f.output.evaluatePromptOnly({
        target: { workspacePrompt: 'improved' },
        evaluationModelKey: 'fixture-ultra',
        openPanel: false,
      })
      await flushPromises()
      expect(f.calls).toHaveLength(2)
      expect(f.calls[1].req.evaluationModelKey).toBe('fixture-ultra')
      f.calls[1].finish(91)
      await result
      if (!originalFinishesFirst) {
        f.calls[0].finish(63)
        await flushPromises()
      }
      expect(f.output.promptOnlyScore.value).toBe(91)
      expect(f.review.view(f.review.versionZero.value).result?.score.overall).toBe(63)
      expect(f.review.view(f.review.authorTarget.value).result?.score.overall).toBe(63)
      const saved = restoreOriginalReviews(JSON.parse(JSON.stringify(f.records.value)))
      const reload = make(ref(saved))
      reload.chain.value = 'chain-A'
      reload.first.value = reload.source.value
      expect(reload.review.view(reload.review.authorTarget.value).result?.score.overall).toBe(63)
      expect(reload.review.view(reload.review.versionZero.value).result?.score.overall).toBe(63)
      expect(reload.calls).toHaveLength(0)
      reload.source.value += ' edited'
      expect(reload.review.view(reload.review.authorTarget.value, true).stale).toBe(true)
      expect(reload.review.view(reload.review.versionZero.value).stale).toBe(false)
      expect(reload.review.view({ chain: 'other-chain', source: reload.first.value }).result).toBeNull()
      reload.scope.stop()
      f.scope.stop()
    },
  )
  it('cancels only the original on edit, ignores late response even after reverting and isolates sessions', async () => {
    const f = make()
    f.start()
    const output = f.output.evaluatePromptOnly({
      target: { workspacePrompt: 'result' },
      evaluationModelKey: 'fixture',
      openPanel: false,
    })
    await flushPromises()
    const before = f.source.value
    f.source.value += '!'
    f.source.value = before
    const old = f.calls.find((x) => x.req.target.workspacePrompt === before)!
    const current = f.calls.find((x) => x.req.target.workspacePrompt === 'result')!
    expect(old.signal.aborted).toBe(true)
    expect(current.signal.aborted).toBe(false)
    old.finish(99)
    current.finish(80)
    await output
    expect(f.records.value).toEqual([])
    f.start()
    await flushPromises()
    f.realm.value = 'session2'
    expect(f.calls[2].signal.aborted).toBe(true)
    f.calls[2].finish(97)
    await flushPromises()
    expect(f.records.value).toEqual([])
    expect(f.save).not.toHaveBeenCalled()
    f.scope.stop()
  })
})
