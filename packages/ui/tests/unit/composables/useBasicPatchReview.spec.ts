import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref, watch, type Ref } from 'vue'
import type { PatchOperation } from '@prompt-optimizer/core'
import {
  remainingCompatible,
  useBasicPatchReview,
  usePreviousDiagnosis,
} from '../../../src/composables/prompt/useBasicPatchReview'
vi.mock('../../../src/composables/ui/useToast', () => ({
  useToast: () => ({ success: vi.fn(), warning: vi.fn() }),
}))
const patch = (oldText: string, newText: string, occurrence?: number): PatchOperation => ({
  oldText,
  newText,
  occurrence,
  op: 'replace',
  instruction: 'fix',
})
describe('diagnostic replacements after an edit', () => {
  it('retains only unreplaced, exact nonoverlapping ranges and never retargets a repeated occurrence', () => {
    const applied = patch('one', 'long replacement'),
      second = patch('two', 'next'),
      before = patch('zero', 'start')
    expect(
      remainingCompatible('zero one two', applied, [applied, second, before, patch('one two', 'wrong')]),
    ).toEqual([second, before])
    expect(remainingCompatible('a a', patch('a', 'b', 1), [patch('a', 'c', 1), patch('a', 'd', 2)])).toEqual([
      patch('a', 'd', 1),
    ])
  })

  it('coalesces duplicate survivors, preserves untouched alternatives at a different location and drops overlapping changes', () => {
    const first = patch('one', 'long replacement'),
      second = patch('two', 'next'),
      alternative = patch('two', 'different')
    expect(
      remainingCompatible('one two', first, [
        first,
        second,
        { ...second },
        { ...second, occurrence: 1 },
        alternative,
        patch('one two', 'wrong'),
      ]),
    ).toEqual([second, alternative])
  })

  it('rejects stale/repeated events even when the remaining occurrence now has the old semantic key', () => {
    const first = patch('A', 'X', 1),
      second = patch('A', 'X', 2),
      third = patch('B', 'Y')
    const text = ref('A A B')
    const origin = ref('origin')
    const version = ref('v1')
    const result = {
      score: { overall: 82, dimensions: [91, 83, 82, 79, 76].map((score, i) => ({ key: String(i), label: String(i), score })) },
      patchPlan: [first, second, { ...second }, { ...second }, { ...second }, third, patch('A', 'Z', 1)],
    }
    const state = reactive({
      'prompt-only': { result: result as typeof result | null, isEvaluating: false },
      'prompt-iterate': { result: null, isEvaluating: false },
      compare: { result: null },
      result: {},
      activeDetail: { type: 'prompt-only' },
    })
    watch(
      text,
      () => {
        state['prompt-only'].result = null
        // Version assessment hydration restores the same receipt on exact undo.
        if (text.value === 'A A B') state['prompt-only'].result = result
      },
      { flush: 'sync' },
    )
    let apply!: (v: { operation: PatchOperation }) => void
    let current!: ReturnType<typeof usePreviousDiagnosis>
    const Child = defineComponent({
      setup() {
        current = usePreviousDiagnosis()
        return () => null
      },
    })
    const record = vi.fn()
    const Host = defineComponent({
      setup() {
        const review = useBasicPatchReview(
          { optimizedPrompt: text, prompt: origin, currentVersionId: version } as never,
          { state, isPanelVisible: ref(true), showDetail: vi.fn() } as never,
          ref({ recordTextReplacement: record }),
        )
        apply = review.apply
        return () => h(Child)
      },
    })
    const host = mount(Host)
    try {
      apply({ operation: state['prompt-only'].result!.patchPlan[0] })
      expect(text.value).toBe('X A B')
      expect(current.value?.operations).toEqual([{ ...second, occurrence: 1 }, third])
      expect(current.value?.result.score.overall).toBe(82)
      expect(state['prompt-only'].result).toBeNull()
      state['prompt-only'].isEvaluating = true
      apply({ operation: current.value!.operations[0] })
      expect(text.value).toBe('X A B')
      expect(current.value?.result.score.overall).toBe(82)
      state['prompt-only'].isEvaluating = false
      apply({ operation: first })
      expect(text.value).toBe('X A B')
      expect(record).toHaveBeenCalledTimes(1)
      const rebased = current.value!.operations[0]
      apply({ operation: rebased })
      expect(text.value).toBe('X X B')
      apply({ operation: rebased })
      expect(text.value).toBe('X X B')
      apply({ operation: current.value!.operations[0] })
      expect(text.value).toBe('X X Y')
      expect(current.value?.operations).toEqual([])
      expect(current.value?.result.score.overall).toBe(82)
      expect(record).toHaveBeenCalledTimes(3)
      expect(current.value?.result.score.dimensions).toEqual(result.score.dimensions)
      text.value = 'A A B' // undo to the exactly assessed version
      expect(state['prompt-only'].result).not.toBeNull()
      expect(current.value?.result.score.dimensions).toEqual(result.score.dimensions)
      expect(current.value?.operations).toEqual([])
      text.value = 'X X Y' // redo
      expect(current.value?.result.score.dimensions).toEqual(result.score.dimensions)
      state['prompt-only'].result = { ...result, score: { overall: 93, dimensions: [] } }
      expect(current.value).toBeUndefined()
      expect(state['prompt-only'].result.score.overall).toBe(93)
      state['prompt-only'].result = { ...result, patchPlan: [patch('Y', 'Z')] }
      apply({ operation: state['prompt-only'].result!.patchPlan[0] })
      expect(current.value?.result.score.overall).toBe(82)
      origin.value = 'edited source'
      expect(current.value?.result.score.overall).toBe(82)
      expect(current.value?.operations).toEqual([])
      version.value = 'other-version'
      expect(current.value).toBeUndefined()
    } finally {
      host.unmount()
    }
  })
})
