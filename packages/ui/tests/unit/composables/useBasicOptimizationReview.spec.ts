import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import {
  PROFESSIONAL_90_TEMPLATE_ID,
  type EvaluationResponse,
  type PatchOperation,
} from '@prompt-optimizer/core'
import { useBasicOptimizationReview } from '../../../src/composables/prompt/useBasicOptimizationReview'

const evaluation = (score: number, patches: PatchOperation[] = []): EvaluationResponse => ({
  type: 'prompt-only',
  score: { overall: score, dimensions: [] },
  metadata: { overallSource: 'weighted-dimensions' },
  patchPlan: patches,
  summary: 'OK',
  improvements: [],
})
function fixture() {
  const input = ref('original')
  const output = ref('old output')
  const version = ref('old-version')
  const templateId = ref<string | null>('user-prompt-basic')
  const enabled = ref(true),
    ready = ref(true)
  const qualityBudget = ref(5)
  const preference = { enabled, ready, initialize: vi.fn(async () => {}) }
  const optimize = vi.fn(async () => {
    output.value = 'new output'
    version.value = 'new-version'
    return output.value
  })
  const cancelOptimize = vi.fn()
  const clearAnalysis = vi.fn()
  const evaluate = vi.fn(
    async (_text: string, _original: string): Promise<EvaluationResponse | null> => evaluation(91),
  )
  const applyPatch = vi.fn((_before: string, after: string, _operation: PatchOperation) => {
    output.value = after
    return true
  })
  const saveWorkspace = vi.fn(async () => {})
  const review = useBasicOptimizationReview({
    input,
    output,
    version,
    templateId,
    qualityBudget,
    preference,
    optimize,
    cancelOptimize,
    clearAnalysis,
    evaluate,
    applyPatch,
    saveWorkspace,
  })
  return {
    input,
    output,
    version,
    templateId,
    enabled,
    ready,
    qualityBudget,
    preference,
    optimize,
    cancelOptimize,
    clearAnalysis,
    evaluate,
    applyPatch,
    saveWorkspace,
    review,
  }
}

describe('Basic optimization with exact output review', () => {
  it('analyzes the new completed output only once, never the old input/output', async () => {
    const f = fixture()
    await f.review.run()
    expect(f.clearAnalysis).toHaveBeenCalledOnce()
    expect(f.evaluate.mock.calls).toEqual([['new output', 'original']])
    expect(f.review.busy.value).toBe(false)
  })

  it.each(['disabled', 'unavailable', 'failed-read'])(
    'does not auto-analyze when preference is %s',
    async (mode) => {
      const f = fixture()
      if (mode === 'disabled') f.enabled.value = false
      if (mode === 'unavailable') f.ready.value = false
      if (mode === 'failed-read') f.preference.initialize.mockRejectedValueOnce(new Error('unavailable'))
      await f.review.run()
      expect(f.optimize).toHaveBeenCalledOnce()
      expect(f.evaluate).not.toHaveBeenCalled()
    },
  )

  it('uses the 90+ workflow even with auto-analyze disabled, without a duplicate ordinary evaluation', async () => {
    const f = fixture()
    f.templateId.value = PROFESSIONAL_90_TEMPLATE_ID
    f.enabled.value = false
    const operation: PatchOperation = {
      op: 'replace',
      oldText: 'new',
      newText: 'improved',
      instruction: 'Make precise',
    }
    f.evaluate.mockResolvedValueOnce(evaluation(80, [operation])).mockResolvedValueOnce(evaluation(92))
    await f.review.run()
    expect(f.optimize).toHaveBeenCalledOnce()
    expect(f.evaluate.mock.calls).toEqual([
      ['new output', 'original'],
      ['improved output', 'original'],
    ])
    expect(f.applyPatch).toHaveBeenCalledWith('new output', 'improved output', operation)
    expect(f.saveWorkspace).toHaveBeenCalledOnce()
    expect(f.review.qualityProgress.value).toMatchObject({ status: 'achieved', score: 92, applied: 1 })
  })

  it('aborts stale analysis on rapid input changes, then accepts only the new run completion', async () => {
    const f = fixture()
    let oldResult!: (response: EvaluationResponse) => void
    f.evaluate.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          oldResult = resolve
        }),
    )
    const old = f.review.run()
    await flushPromises()
    expect(f.evaluate.mock.calls).toEqual([['new output', 'original']])
    f.input.value = 'changed input'
    expect(f.review.busy.value).toBe(false)
    expect(f.cancelOptimize).toHaveBeenCalledOnce()
    f.optimize.mockImplementationOnce(async () => {
      f.output.value = 'different result'
      f.version.value = 'v3'
      return f.output.value
    })
    await f.review.run()
    oldResult(evaluation(90))
    await old
    expect(f.evaluate.mock.calls).toEqual([
      ['new output', 'original'],
      ['different result', 'changed input'],
    ])
    expect(f.output.value).toBe('different result')
    expect(f.applyPatch).not.toHaveBeenCalled()
    expect(f.review.busy.value).toBe(false)
  })

  it('cancels the 90+ loop when output changes during an evaluation, never applying the late patch', async () => {
    const f = fixture()
    f.templateId.value = PROFESSIONAL_90_TEMPLATE_ID
    let complete!: (result: EvaluationResponse) => void
    f.evaluate.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          complete = resolve
        }),
    )
    const pending = f.review.run()
    await flushPromises()
    f.output.value = 'edited in workspace'
    complete(evaluation(70, [{ op: 'replace', oldText: 'new', newText: 'late', instruction: '' }]))
    await pending
    expect(f.review.qualityProgress.value?.status).toBe('cancelled')
    expect(f.output.value).toBe('edited in workspace')
    expect(f.applyPatch).not.toHaveBeenCalled()
  })

  it('never sends analysis for a failed or explicitly cancelled optimization', async () => {
    const f = fixture()
    f.optimize.mockResolvedValueOnce(null)
    await f.review.run()
    expect(f.evaluate).not.toHaveBeenCalled()
    f.optimize.mockImplementationOnce(async () => {
      f.output.value = 'incomplete token'
      throw new Error('test failure')
    })
    await f.review.run()
    expect(f.evaluate).not.toHaveBeenCalled()
    let finish!: (text: string) => void
    f.optimize.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    const pending = f.review.run()
    f.review.cancel()
    finish('stale result')
    await pending
    expect(f.evaluate).not.toHaveBeenCalled()
    expect(f.review.busy.value).toBe(false)
  })
})
