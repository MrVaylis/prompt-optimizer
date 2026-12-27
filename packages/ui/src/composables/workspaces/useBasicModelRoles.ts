import { computed, type Ref } from 'vue'
import type { AppServices } from '../../types/services'
import { useFunctionModelManager } from '../model/useFunctionModelManager'

/** Session choices are references to saved connections plus local parameters, never cloned connections. */
export function useBasicModelRoles(
  services: Ref<AppServices | null>,
  session: { selectedEvaluationModelKey: string },
) {
  const defaults = useFunctionModelManager(services)
  const reviewer = computed(() => session.selectedEvaluationModelKey || defaults.basicReviewer.value)
  const loadAuthorDefault = async () => {
    if (!defaults.isInitialized.value) await defaults.initialize()
    return defaults.basicAuthor.value
  }
  const resolveReviewer = async () => {
    const selected = reviewer.value
    if (selected || defaults.isInitialized.value) return selected
    await defaults.initialize()
    return defaults.basicReviewer.value
  }
  const reviewerForRun = (fallback: string) => reviewer.value || defaults.resolveEvaluationModelKey(fallback)
  return { reviewer, loadAuthorDefault, resolveReviewer, reviewerForRun }
}
