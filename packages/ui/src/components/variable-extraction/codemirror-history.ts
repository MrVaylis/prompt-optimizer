import { type EditorView, type ViewUpdate } from '@codemirror/view'
import { type Compartment, Transaction } from '@codemirror/state'
import { history, isolateHistory } from '@codemirror/commands'
import {
  type EditorHistory,
  editorHistoryDirection,
  textareaText,
  modelOffset,
  textareaOffset,
  projectTextareaEdit,
} from '../../utils/editor-history'

/** Bridge the LF-only CodeMirror document to the exact shared model/history. */
export function handleSharedHistoryShortcut(
  event: KeyboardEvent,
  view: EditorView,
  sharedHistory: EditorHistory | undefined,
  readonly: boolean,
): boolean {
  const direction = editorHistoryDirection(event)
  if (!sharedHistory || !direction || readonly || view.composing) return false
  event.preventDefault()
  const document = sharedHistory.text
  if (textareaText(document) !== view.state.doc.toString()) {
    sharedHistory.reset(view.state.doc.toString())
    return true
  }
  const result = sharedHistory.move(direction, document)
  if (result) {
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: textareaText(result.text) },
      selection: {
        anchor: textareaOffset(result.text, result.selection.anchor),
        head: textareaOffset(result.text, result.selection.head ?? result.selection.anchor),
      },
      annotations: Transaction.addToHistory.of(false),
    })
  }
  return true
}

export function recordCodeMirrorEdit(update: ViewUpdate, sharedHistory?: EditorHistory): string {
  const newValue = update.state.doc.toString()
  if (!sharedHistory) return newValue
  const prior = sharedHistory.text
  const emittedValue = projectTextareaEdit(prior, newValue)
  const begin = update.startState.selection.main
  const end = update.state.selection.main
  const isolated = update.transactions.some(
    (tr) =>
      tr.annotation(isolateHistory) === 'full' ||
      tr.isUserEvent('input.paste') ||
      tr.isUserEvent('input.replace'),
  )
  sharedHistory.record(prior, emittedValue, {
    isolated,
    selectionBefore: { anchor: modelOffset(prior, begin.anchor), head: modelOffset(prior, begin.head) },
    selectionAfter: {
      anchor: modelOffset(emittedValue, end.anchor),
      head: modelOffset(emittedValue, end.head),
    },
    userEvent: update.transactions.some((tr) => tr.isUserEvent('delete')) ? 'delete' : 'input.type',
  })
  return emittedValue
}

export function recordCodeMirrorSelection(update: ViewUpdate, sharedHistory?: EditorHistory): void {
  if (!sharedHistory) return
  const { anchor, head } = update.state.selection.main
  sharedHistory.select({
    anchor: modelOffset(sharedHistory.text, anchor),
    head: modelOffset(sharedHistory.text, head),
  })
}

/** An unmatched parent update is a new document/snapshot, not a local edit. */
export function synchronizeCodeMirrorDocument(
  view: EditorView,
  newValue: string,
  compartment: Compartment,
  sharedHistory?: EditorHistory,
) {
  if (!sharedHistory) view.dispatch({ effects: compartment.reconfigure([]) })
  view.dispatch({
    changes: { from: 0, to: view.state.doc.length, insert: newValue },
    annotations: Transaction.addToHistory.of(false),
  })
  if (!sharedHistory) view.dispatch({ effects: compartment.reconfigure(history()) })
}

export function replaceCodeMirrorDocument(
  view: EditorView | null,
  value: string,
  readonly: boolean,
): boolean {
  if (!view || readonly) return false
  view.dispatch({
    annotations: isolateHistory.of('full'),
    userEvent: 'input.replace',
    changes: { from: 0, to: view.state.doc.length, insert: value },
  })
  return true
}

export function replaceCodeMirrorSelection(view: EditorView | null, text: string, readonly: boolean): void {
  if (!view || readonly) return
  const { from, to } = view.state.selection.main
  view.dispatch({
    annotations: isolateHistory.of('full'),
    userEvent: 'input.replace',
    changes: { from, to, insert: text },
    selection: { anchor: from + text.length },
  })
}
