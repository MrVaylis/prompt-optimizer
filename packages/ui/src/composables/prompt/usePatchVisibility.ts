import { computed, inject, provide, type InjectionKey } from 'vue'
import { diagnosticPatchKey, type PatchOperation } from '@prompt-optimizer/core'

type IsPatchApplied = (operation: PatchOperation) => boolean
const patchVisibilityKey: InjectionKey<IsPatchApplied> = Symbol('diagnostic patch visibility')

/** One provider per workspace/editor; the drawer and all score popovers read
 * the same transaction-backed state, including after closing/reopening. */
export function providePatchVisibility(isPatchApplied: IsPatchApplied) {
  provide(patchVisibilityKey, isPatchApplied)
}

export function usePendingDiagnosticPatches(getOperations: () => readonly PatchOperation[] | undefined) {
  const isPatchApplied = inject(patchVisibilityKey, () => false)
  return computed(() => {
    // Received/imported legacy plans may contain duplicate objects. Keep one
    // canonical card per edit and hide the entire group if any member has a
    // receipt in this editor; a separate evaluation still has new identities.
    const groups = new Map<string, { operation: PatchOperation; key: string; applied: boolean }>()
    for (const operation of getOperations() ?? []) {
      const key = diagnosticPatchKey(operation)
      const existing = groups.get(key)
      if (existing) existing.applied ||= isPatchApplied(operation)
      else groups.set(key, { operation, key, applied: isPatchApplied(operation) })
    }
    return [...groups.values()].filter((item) => !item.applied)
  })
}
