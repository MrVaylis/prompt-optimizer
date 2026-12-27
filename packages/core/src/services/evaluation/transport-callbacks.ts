import type { EvaluationStreamHandlers } from './types'
export function evaluationTransportCallbacks(callbacks: EvaluationStreamHandlers) {
  const { signal, onServiceTier, onProviderDispatch } = callbacks
  return { signal, onServiceTier, onProviderDispatch }
}
