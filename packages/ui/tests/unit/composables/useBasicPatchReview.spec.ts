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
    const result = {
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
          { optimizedPrompt: text, prompt: ref('origin'), currentVersionId: ref('v1') } as never,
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
      expect(record).toHaveBeenCalledTimes(3)
    } finally {
      host.unmount()
    }
  })
})
