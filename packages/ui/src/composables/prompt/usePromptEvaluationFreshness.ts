import { computed, reactive } from 'vue'
import { evaluationTargetFingerprint } from './useEvaluation'

type TextEvaluationType = 'prompt-only' | 'prompt-iterate'

interface PromptEvaluationFreshnessSource {
  prompt: () => string
  iterationNote: () => string
  type: () => TextEvaluationType
  hasResult: () => boolean
  completedTarget: (type: TextEvaluationType) => string | undefined
}

/** Use the exact target attached to the completed request. Evaluations from
 * older persisted state may omit that metadata; keep their local legacy
 * fingerprints and the previous whitespace normalization in that case. */
export function usePromptEvaluationFreshness(source: PromptEvaluationFreshnessSource) {
  const legacy = reactive<Record<TextEvaluationType, string>>({
    'prompt-only': '',
    'prompt-iterate': '',
  })

  const iterationRequirement = (type: TextEvaluationType) =>
    type === 'prompt-iterate' ? source.iterationNote().trim() : undefined

  const legacyFingerprint = (type: TextEvaluationType) => {
    const prompt = source.prompt().trim()
    return type === 'prompt-iterate'
      ? JSON.stringify([prompt, iterationRequirement(type)])
      : prompt
  }

  const recordLegacyEvaluation = (type: TextEvaluationType) => {
    legacy[type] = legacyFingerprint(type)
  }

  const isEvaluationStale = computed(() => {
    if (!source.hasResult()) return false
    const type = source.type()
    const completedTarget = source.completedTarget(type)
    if (completedTarget) {
      return completedTarget !== evaluationTargetFingerprint(source.prompt(), iterationRequirement(type))
    }

    return !!legacy[type] && legacy[type] !== legacyFingerprint(type)
  })

  return { isEvaluationStale, recordLegacyEvaluation }
}
