import type { IPreferenceService } from '@prompt-optimizer/core'
import type { EditorHistory, EditorReceipt } from '../../utils/editor-history'
import { scopedServerPreferences } from './serverWorkspaces'

const key = 'workspace:editor-checkpoints'
const MAX_BYTES = 2 * 1024 * 1024
let service: IPreferenceService | undefined
let docs = new Map<string, EditorReceipt>()
let timer: ReturnType<typeof setTimeout> | undefined
let changed = false
let saving: Promise<void> = Promise.resolve()

export async function initializeEditorCheckpoints(scoped: IPreferenceService) {
  if (!scopedServerPreferences(scoped)) return
  const entries = await scoped.get<[string, EditorReceipt][]>(key, [])
  service = scoped
  docs = new Map(Array.isArray(entries) ? entries : [])
}
export function attachEditorCheckpoint(history: EditorHistory, getKey: () => string | undefined) {
  history.checkpoints = {
    restore(text) {
      const field = getKey(),
        receipt = field && docs.get(field)
      return receipt && receipt.doc === text ? receipt : undefined
    },
    changed() {
      const field = getKey()
      if (!service || !field) return
      const receipt = history.snapshot()
      docs.delete(field)
      // Bound the optional editing trail independently of the actual prompt and history records.
      if (receipt && JSON.stringify(receipt).length * 2 < MAX_BYTES) docs.set(field, receipt)
      while (docs.size > 12 || (docs.size > 0 && JSON.stringify([...docs]).length * 2 > MAX_BYTES))
        docs.delete(docs.keys().next().value!)
      changed = true
      clearTimeout(timer)
      timer = setTimeout(() => {
        void flushEditorCheckpoints().catch(() => {})
      }, 350)
    },
  }
  history.reset(history.text)
}
export async function flushEditorCheckpoints() {
  clearTimeout(timer)
  const target = service
  if (changed && target) {
    const value = [...docs]
    changed = false
    saving = saving
      .catch(() => {})
      .then(() => target.set(key, value))
      .catch((e) => {
        changed = true
        throw e
      })
  }
  await saving
}
