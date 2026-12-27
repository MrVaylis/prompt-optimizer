import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { reactive, ref } from 'vue'
import { EvaluationKey } from '../../../src/composables/prompt/useEvaluationContext'
import { evaluationTargetFingerprint } from '../../../src/composables/prompt/useEvaluation'
import PromptPanel from '../../../src/components/PromptPanel.vue'
import EvaluationScoreBadge from '../../../src/components/evaluation/EvaluationScoreBadge.vue'

const evaluationResult = {
  score: { overall: 80, dimensions: [] },
  summary: '',
  improvements: [],
}

function mountPanel(prompt: string, type: 'prompt-only' | 'prompt-iterate', note?: string) {
  const state = reactive({
    'prompt-only': {
      result: evaluationResult,
      targetFingerprint: type === 'prompt-only' ? evaluationTargetFingerprint(prompt) : undefined,
    },
    'prompt-iterate': {
      result: evaluationResult,
      targetFingerprint:
        type === 'prompt-iterate' ? evaluationTargetFingerprint(prompt, note?.trim()) : undefined,
    },
  })
  const wrapper = mount(PromptPanel, {
    props: {
      originalPrompt: 'original',
      optimizedPrompt: prompt,
      optimizationMode: 'user',
      versions: note
        ? [{ id: 'v1', version: 1, originalPrompt: 'original', optimizedPrompt: prompt, iterationNote: note }]
        : [],
      currentVersionId: note ? 'v1' : '',
    },
    global: {
      provide: {
        [EvaluationKey]: {
          state,
          isEvaluatingPromptOnly: ref(false),
          isEvaluatingPromptIterate: ref(false),
          promptOnlyScore: ref(80),
          promptIterateScore: ref(80),
          promptOnlyLevel: ref('good'),
          promptIterateLevel: ref('good'),
          hasPromptOnlyResult: ref(true),
          hasPromptIterateResult: ref(true),
        },
      },
      stubs: {
        EvaluationScoreBadge: true,
        OutputDisplay: {
          template: '<div />',
          methods: { forceRefreshContent() {}, forceExitEditing() {} },
        },
        Modal: true,
        TemplateSelect: true,
        FocusAnalyzeButton: true,
        AnalyzeActionIcon: true,
      },
    },
  })
  return { wrapper, state, stale: () => wrapper.getComponent(EvaluationScoreBadge).props('stale') }
}

describe('prompt score badge request-target freshness', () => {
  it('uses the completed exact fingerprint even when no local button was clicked', async () => {
    const prompt = '## Report\r\nkeep  spaces'
    const { wrapper, state, stale } = mountPanel(prompt, 'prompt-only')
    try {
      expect(stale()).toBe(false)
      await wrapper.setProps({ optimizedPrompt: prompt + ' ' })
      expect(stale()).toBe(true)
      await wrapper.setProps({ optimizedPrompt: prompt })
      expect(stale()).toBe(false)
      // A late completion for earlier text must not become current.
      state['prompt-only'].targetFingerprint = evaluationTargetFingerprint('old text')
      await wrapper.vm.$nextTick()
      expect(stale()).toBe(true)
      state['prompt-only'].targetFingerprint = evaluationTargetFingerprint(prompt)
      await wrapper.vm.$nextTick()
      expect(stale()).toBe(false)
    } finally {
      wrapper.unmount()
    }
  })

  it('includes the transmitted iteration requirement in the target fingerprint', async () => {
    const { wrapper, stale } = mountPanel('prompt', 'prompt-iterate', '  preserve report  ')
    try {
      expect(stale()).toBe(false)
      await wrapper.setProps({
        versions: [
          {
            id: 'v1',
            version: 1,
            originalPrompt: 'original',
            optimizedPrompt: 'prompt',
            iterationNote: 'other note',
          },
        ],
      })
      expect(stale()).toBe(true)
    } finally {
      wrapper.unmount()
    }
  })
})
