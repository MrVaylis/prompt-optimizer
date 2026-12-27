import { nextTick, onScopeDispose, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { IPromptService, OptimizationRequest } from '@prompt-optimizer/core'
import { useToast } from '../ui/useToast'
import { getI18nErrorMessage } from '../../utils/error'
import { sameOptimizationSource, watchOptimizationGuard } from '../prompt/useOptimizationSnapshot'

interface Options {
  service: () => IPromptService
  request: () => OptimizationRequest
  source: () => readonly unknown[]
  prompt: { value: string }
  reasoning: { value: string }
  version: Ref<string>
  optimizing: Ref<boolean>
  persist: (mayApply: () => boolean) => Promise<boolean>
}

export function buildSingleImageOptimizationRequest(input: {
  targetPrompt: string
  templateId: string
  modelKey: string
  b64: string
  mimeType: string
}): OptimizationRequest {
  return {
    optimizationMode: 'user',
    targetPrompt: input.targetPrompt,
    templateId: input.templateId,
    modelKey: input.modelKey,
    inputImages: [{ b64: input.b64, mimeType: input.mimeType || 'image/png' }],
  }
}

/** Only an actual, current stream completion can be returned for automatic analysis. */
export function useStreamedImagePromptOptimization(options: Options) {
  const { t } = useI18n()
  const toast = useToast()
  let active: AbortController | null = null
  onScopeDispose(() => active?.abort())

  return async (): Promise<string | null> => {
    if (active || options.optimizing.value) return null
    const controller = new AbortController()
    active = controller
    const guard = watchOptimizationGuard(sameOptimizationSource(options.source), () => controller.abort())
    let output = ''
    let completed: string | null = null
    let received = false
    const version = options.version.value
    const current = () => !controller.signal.aborted && guard.isCurrent()
    const matchesOutput = () =>
      current() && options.prompt.value === output && options.version.value === version
    options.optimizing.value = true
    options.prompt.value = ''
    options.reasoning.value = ''
    try {
      await nextTick()
      if (!current()) return null
      await options.service().optimizePromptStream(options.request(), {
        signal: controller.signal,
        onToken: (token) => {
          if (!current() || received) return
          if (!matchesOutput()) {
            controller.abort()
            return
          }
          output += token
          options.prompt.value = output
        },
        onReasoningToken: (token) => {
          if (current() && !received) options.reasoning.value += token
        },
        onComplete: async (response) => {
          if (received || !matchesOutput()) return
          received = true
          if (!output && response?.content) {
            output = response.content
            options.prompt.value = output
          }
          if (!output.trim()) return
          const mayApply = await options.persist(matchesOutput)
          if (!mayApply || !current() || options.prompt.value !== output) return
          completed = output
          toast.success(t('toast.success.optimizeSuccess'))
        },
        onError: (error) => {
          throw error
        },
      })
    } catch (error) {
      completed = null
      if (!controller.signal.aborted) toast.error(getI18nErrorMessage(error, t('toast.error.optimizeFailed')))
    } finally {
      guard.stop()
      if (active === controller) active = null
      options.optimizing.value = false
    }
    return current() && options.prompt.value === completed ? completed : null
  }
}
