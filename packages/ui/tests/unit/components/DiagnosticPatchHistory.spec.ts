import { describe, expect, it } from 'vitest'
import { reactive, computed } from 'vue'
import { EditorHistory } from '../../../src/utils/editor-history'
import { applyPatchOperationsToText, type PatchOperation } from '@prompt-optimizer/core'

const operation = (oldText: string, newText: string, more: Partial<PatchOperation> = {}): PatchOperation => ({
  op: 'replace',
  oldText,
  newText,
  instruction: 'Уточнить',
  ...more,
})

function apply(history: EditorHistory, op: PatchOperation): boolean {
  const before = history.text
  const result = applyPatchOperationsToText(before, op)
  if (!result.ok) return false
  history.record(before, result.text, { isolated: true, patchOperations: [op] })
  return true
}

describe('diagnostic replacement receipts', () => {
  it('reactively hides only the successful operation and restores it through undo/redo', () => {
    const history = new EditorHistory('alpha beta alpha')
    const second = reactive(operation('alpha', 'item', { occurrence: 2 }))
    const first = reactive(operation('alpha', 'item', { occurrence: 1 }))
    const pending = computed(() => [first, second].filter((op) => !history.isPatchApplied(op)))
    expect(pending.value).toEqual([first, second])
    expect(apply(history, second)).toBe(true)
    expect(history.text).toBe('alpha beta item')
    expect(pending.value).toEqual([first])
    // An identical new diagnosis (another analysis result) is independent.
    expect(history.isPatchApplied({ ...second })).toBe(false)
    expect(history.move('undo', history.text)?.text).toBe('alpha beta alpha')
    expect(pending.value).toEqual([first, second])
    expect(history.move('redo', history.text)?.text).toBe('alpha beta item')
    expect(pending.value).toEqual([first])
  })

  it('does not hide missing, out-of-range, stale, or no-op operations', () => {
    const history = new EditorHistory('alpha beta alpha')
    for (const patch of [
      operation('missing', 'item'),
      operation('alpha', 'item', { occurrence: 3 }),
      operation('alpha', 'alpha'),
    ]) {
      expect(apply(history, patch)).toBe(false)
      expect(history.isPatchApplied(patch)).toBe(false)
    }
    const patch = operation('alpha', 'item', { occurrence: 2 })
    // A caller supplied an edit unrelated to the claimed diagnosis.
    history.record(history.text, 'item beta alpha', { isolated: true, patchOperations: [patch] })
    expect(history.isPatchApplied(patch)).toBe(false)
    expect(history.text).toBe('item beta alpha')
  })

  it('keeps independent receipts after unrelated edits, invalidates the touched span, and restores it on undo', () => {
    const history = new EditorHistory('first | second | third')
    const first = operation('first', 'F')
    const third = operation('third', 'THREE')
    expect(apply(history, first)).toBe(true)
    expect(apply(history, third)).toBe(true)
    const patched = history.text
    history.record(patched, 'prefix ' + patched, { isolated: true })
    expect(history.isPatchApplied(first)).toBe(true)
    expect(history.isPatchApplied(third)).toBe(true)
    history.record(history.text, history.text.replace('THREE', 'changed'), { userEvent: 'input.type' })
    expect(history.isPatchApplied(first)).toBe(true)
    expect(history.isPatchApplied(third)).toBe(false)
    expect(history.move('undo', history.text)?.text).toBe('prefix ' + patched)
    expect(history.isPatchApplied(third)).toBe(true)
    expect(history.move('redo', history.text)?.text).toContain('changed')
    expect(history.isPatchApplied(third)).toBe(false)
    expect(history.isPatchApplied(first)).toBe(true)
  })

  it('retains the insert receipt even when oldText remains, and tracks the exact empty deletion site', () => {
    const history = new EditorHistory('header | remove | tail')
    const insert = operation('header', 'header detail', { op: 'insert' })
    const remove = operation('remove', '', { op: 'delete' })
    expect(apply(history, insert)).toBe(true)
    expect(history.text).toContain(insert.oldText)
    expect(apply(history, remove)).toBe(true)
    expect(history.isPatchApplied(insert)).toBe(true)
    expect(history.isPatchApplied(remove)).toBe(true)
    const after = history.text
    history.record(after, after.replace('|  |', '| remove |'), { isolated: true })
    expect(history.isPatchApplied(remove)).toBe(false)
    expect(history.isPatchApplied(insert)).toBe(true)
    expect(history.move('undo', history.text)?.text).toBe(after)
    expect(history.isPatchApplied(remove)).toBe(true)
  })

  it('tracks a batch as one exact transaction without discarding untouched intermediate receipts', () => {
    const history = new EditorHistory('A middle B')
    const mid = operation('middle', 'MIDDLE')
    const a = operation('A', 'one')
    const b = operation('B', 'two')
    apply(history, mid)
    const before = history.text
    history.record(before, 'one MIDDLE two', { isolated: true, patchOperations: [a, b] })
    expect([a, b, mid].every((op) => history.isPatchApplied(op))).toBe(true)
    expect(history.move('undo', history.text)?.text).toBe(before)
    expect(history.isPatchApplied(mid)).toBe(true)
    expect(history.isPatchApplied(a)).toBe(false)
    expect(history.isPatchApplied(b)).toBe(false)
    expect(history.move('redo', history.text)?.text).toBe('one MIDDLE two')
    expect([a, b, mid].every((op) => history.isPatchApplied(op))).toBe(true)
  })

  it('retains the exact CRLF text and receipt across replacement history', () => {
    const history = new EditorHistory('# Заголовок\r\nслово')
    const patch = operation('слово', '## Отчёт\r\nkeep  spaces')
    const before = history.text
    expect(apply(history, patch)).toBe(true)
    const after = '# Заголовок\r\n## Отчёт\r\nkeep  spaces'
    expect(history.text).toBe(after)
    expect(history.isPatchApplied(patch)).toBe(true)
    expect(history.move('undo', after)?.text).toBe(before)
    expect(history.isPatchApplied(patch)).toBe(false)
    expect(history.move('redo', before)?.text).toBe(after)
    expect(history.isPatchApplied(patch)).toBe(true)
  })

  it('keeps the identity scoped to the current editor/version and invalidates redo on a new edit', () => {
    const history = new EditorHistory('alpha beta')
    const another = new EditorHistory(history.text)
    const patch = operation('alpha', 'item')
    apply(history, patch)
    expect(another.isPatchApplied(patch)).toBe(false)
    history.move('undo', history.text)
    history.record(history.text, history.text + ' extra')
    expect(history.move('redo', history.text)).toBeUndefined()
    expect(history.isPatchApplied(patch)).toBe(false)
    apply(history, patch)
    expect(history.isPatchApplied(patch)).toBe(true)
    history.reset(history.text)
    expect(history.isPatchApplied(patch)).toBe(false)
  })
})
