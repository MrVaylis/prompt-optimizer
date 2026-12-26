import { computed, inject, provide, type InjectionKey } from 'vue'
import type { PatchOperation } from '@prompt-optimizer/core'

type IsPatchApplied = (operation: PatchOperation) => boolean
const patchVisibilityKey: InjectionKey<IsPatchApplied> = Symbol('diagnostic patch visibility')

/** One provider per workspace/editor; the drawer and all score popovers read
 * the same transaction-backed state, including after closing/reopening. */
export function providePatchVisibility(isPatchApplied: IsPatchApplied) {
  provide(patchVisibilityKey, isPatchApplied)
}

export function usePendingDiagnosticPatches(getOperations: () => readonly PatchOperation[] | undefined) {
  const isPatchApplied = inject(patchVisibilityKey, () => false)
  return computed(() => (getOperations() ?? []).flatMap((operation, index) =>
    isPatchApplied(operation) ? [] : [{ operation, index }]
  ))
}
