import { describe, expect, it } from 'vitest'
import { ref } from 'vue'
import { evaluationTargetFingerprint } from '../../../src/composables/prompt/useEvaluation'
import { usePromptEvaluationFreshness } from '../../../src/composables/prompt/usePromptEvaluationFreshness'

describe('prompt evaluation freshness fallback', () => {
  it('keeps the legacy local fingerprint per evaluation type, including its normalization', () => {
    const prompt = ref('prompt')
    const note = ref('note')
    const type = ref<'prompt-only' | 'prompt-iterate'>('prompt-only')
    const hasResult = ref(true)
    const completed = ref<string>()
    const { isEvaluationStale, recordLegacyEvaluation } = usePromptEvaluationFreshness({
      prompt: () => prompt.value,
      iterationNote: () => note.value,
      type: () => type.value,
      hasResult: () => hasResult.value,
      completedTarget: () => completed.value,
    })
    expect(isEvaluationStale.value).toBe(false)
    recordLegacyEvaluation('prompt-only')
    prompt.value = ' prompt  '
    expect(isEvaluationStale.value).toBe(false)
    prompt.value = 'changed'
    expect(isEvaluationStale.value).toBe(true)
    type.value = 'prompt-iterate'
    expect(isEvaluationStale.value).toBe(false)
    recordLegacyEvaluation('prompt-iterate')
    note.value = 'other note'
    expect(isEvaluationStale.value).toBe(true)
    completed.value = evaluationTargetFingerprint('changed', 'other note')
    expect(isEvaluationStale.value).toBe(false)
    prompt.value = 'changed '
    expect(isEvaluationStale.value).toBe(true)
    hasResult.value = false
    expect(isEvaluationStale.value).toBe(false)
  })
})
