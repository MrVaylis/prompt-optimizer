import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import {
  EditorHistory,
  editorHistoryDirection,
  textareaText,
  projectTextareaEdit,
  modelOffset,
  textareaOffset,
} from '../../../src/utils/editor-history'
import InlineDiff from '../../../src/components/evaluation/InlineDiff.vue'

describe('editor undo/redo history', () => {
  it('treats a partial and then a bulk replacement as separate exact transactions', () => {
    const original = 'one *part*\r\npart\r\n## report\r\nkeep  spaces'
    const partial = original.replace('*part*', '**other**')
    const bulk = partial.replaceAll('part', 'item').replaceAll('other', 'item')
    const state = new EditorHistory(original)
    state.select({ anchor: 4, head: 10 })
    state.record(original, partial, { isolated: true })
    state.record(partial, bulk, { isolated: true })
    expect(state.move('undo', bulk)?.text).toBe(partial)
    expect(state.move('undo', partial)).toEqual({ text: original, selection: { anchor: 4, head: 10 } })
    expect(state.move('redo', original)?.text).toBe(partial)
    expect(state.move('redo', partial)?.text).toBe(bulk)
  })
  it('preserves untranslated CRLF spans and maps native textarea offsets', () => {
    const source = 'header\r\nword\r\nreport'
    expect(textareaText(source)).toBe('header\nword\nreport')
    expect(projectTextareaEdit(source, 'header\nword!\nreport')).toBe('header\r\nword!\r\nreport')
    expect(modelOffset(source, 7)).toBe(8)
    expect(textareaOffset(source, 8)).toBe(7)
  })
  it('does not overwrite different editors or obsolete versions and clears redo after a new edit', () => {
    const first = new EditorHistory('A')
    const second = new EditorHistory('X')
    first.record('A', 'B', { isolated: true })
    second.record('X', 'Y', { isolated: true })
    expect(first.move('undo', 'B')?.text).toBe('A')
    expect(second.text).toBe('Y')
    second.record('Y', 'Z', { isolated: true })
    first.record('A', 'A typed', { userEvent: 'input.type' })
    expect(first.move('redo', 'A typed')).toBeUndefined()
    expect(first.move('undo', 'A typed')?.text).toBe('A')
    expect(second.move('undo', 'Z')?.text).toBe('Y')
    first.sync('new version')
    expect(first.move('undo', 'new version')).toBeUndefined()
    second.record('Y', 'YY', { isolated: true })
    expect(second.move('undo', 'unrelated external value')).toBeUndefined()
    expect(second.text).toBe('unrelated external value')
  })
  it.each([
    ['z', false, 'undo'],
    ['Z', true, 'redo'],
    ['y', false, 'redo'],
    ['Enter', false, undefined],
  ] as const)('handles Windows Ctrl+%s shortcut (shift=%s)', (key, shiftKey, expected) => {
    expect(editorHistoryDirection(new KeyboardEvent('keydown', { key, ctrlKey: true, shiftKey }))).toBe(
      expected,
    )
  })
  it('leaves other shortcuts and IME composition to the editor', () => {
    expect(editorHistoryDirection(new KeyboardEvent('keydown', { key: 'z' }))).toBeUndefined()
    expect(
      editorHistoryDirection(new KeyboardEvent('keydown', { key: 'y', ctrlKey: true, altKey: true })),
    ).toBeUndefined()
    expect(
      editorHistoryDirection(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, isComposing: true })),
    ).toBeUndefined()
  })
  it('shows exact original and replacement text in separate blocks, including multiline Markdown', () => {
    const oldText = '**word**\n\nword  word\n## Report'
    const newText = '**item**\n\nword  item\n## Report'
    const wrapper = mount(InlineDiff, { props: { oldText, newText } })
    expect(wrapper.get('[data-testid="patch-before"] .diff-value').element.textContent).toBe(oldText)
    expect(wrapper.get('[data-testid="patch-after"] .diff-value').element.textContent).toBe(newText)
    expect(wrapper.findAll('.diff-value')).toHaveLength(2)
    wrapper.unmount()
  })
})

it('keeps AI/external source replacement as one local edit and resets native history on a different document', async () => {
  const { default: VariableAwareInput } =
    await import('../../../src/components/variable-extraction/VariableAwareInput.vue')
  const { undo, redo } = await import('@codemirror/commands')
  const wrapper = mount(VariableAwareInput, { props: { modelValue: 'alpha alpha' } })
  try {
    const view = wrapper.vm.getEditorView()
    expect(view).toBeTruthy()
    if (!view) throw Error('CodeMirror was not initialized')
    expect(wrapper.vm.setValue('{{value}} {{value}}')).toBe(true)
    const replacement = view.state.doc.toString()
    expect(replacement).toBe('{{value}} {{value}}')
    await wrapper.setProps({ modelValue: replacement })
    expect(undo(view)).toBe(true)
    expect(wrapper.vm.getValue()).toBe('alpha alpha')
    await wrapper.setProps({ modelValue: 'alpha alpha' })
    expect(redo(view)).toBe(true)
    expect(wrapper.vm.getValue()).toBe(replacement)
    await wrapper.setProps({ modelValue: 'new document' })
    expect(undo(view)).toBe(false)
    expect(wrapper.vm.getValue()).toBe('new document')
  } finally {
    wrapper.unmount()
  }
})
