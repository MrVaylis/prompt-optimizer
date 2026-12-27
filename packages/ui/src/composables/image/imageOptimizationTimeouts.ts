export type ImageOptimizationAbortKind = 'cancelled' | 'first-token-timeout' | 'total-timeout' | 'unmounted'

/** One timeout pair per explicit image optimization; never leaves a live timer after settlement. */
export function createImageOptimizationTimeouts(
  controller: AbortController,
  firstTokenMs: number,
  totalMs: number,
  onAbort: (kind: ImageOptimizationAbortKind) => void,
) {
  const abort = (kind: ImageOptimizationAbortKind) => {
    if (controller.signal.aborted) return
    onAbort(kind)
    controller.abort(new DOMException(kind, 'AbortError'))
  }
  const firstTimer = setTimeout(() => abort('first-token-timeout'), firstTokenMs)
  const totalTimer = setTimeout(() => abort('total-timeout'), totalMs)
  const received = () => clearTimeout(firstTimer)
  const complete = () => clearTimeout(totalTimer)
  const dispose = () => {
    received()
    complete()
  }
  return { abort, received, complete, dispose }
}
