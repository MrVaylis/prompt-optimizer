import { EditorState, type EditorSelection, Transaction } from '@codemirror/state'
import { history, historyField, undoDepth, redoDepth, isolateHistory, undo, redo } from '@codemirror/commands'
import { shallowRef, type ShallowRef } from 'vue'
import type { PatchOperation } from '@prompt-optimizer/core'
import {
  diagnosticReceiptField,
  diagnosticReceiptHistory,
  diagnosticTransaction,
  hasDiagnosticReceipt,
} from './diagnostic-patch-history'

export interface EditorReceipt {
  doc: string
  selection: unknown
  history: unknown
}
const editorExtensions = () => [
  EditorState.lineSeparator.of('\n'),
  history(),
  diagnosticReceiptField,
  diagnosticReceiptHistory,
]
type Direction = 'undo' | 'redo'
export type TextSelection = { anchor: number; head?: number }
interface TextEdit {
  text: string
  selection: TextSelection
}

export function editorHistoryDirection(event: KeyboardEvent): Direction | undefined {
  if (!(event.ctrlKey || event.metaKey) || event.altKey || event.isComposing) return
  const key = event.key.toLowerCase()
  if (key === 'z') return event.shiftKey ? 'redo' : 'undo'
  if (key === 'y' && !event.shiftKey) return 'redo'
}

function changeBetween(before: string, after: string) {
  let from = 0
  while (from < before.length && from < after.length && before[from] === after[from]) from++
  let suffix = 0
  while (
    suffix < before.length - from &&
    suffix < after.length - from &&
    before[before.length - suffix - 1] === after[after.length - suffix - 1]
  )
    suffix++
  return { from, to: before.length - suffix, insert: after.slice(from, after.length - suffix) }
}

// Native textareas expose LF even when the underlying document contains CRLF.
// Keep unchanged model spans exact instead of treating DOM newline normalization
// as an unrelated edit or replacing every line ending on the first keystroke.
export const textareaText = (text: string) => text.replace(/\r\n?/g, '\n')

export function modelOffset(text: string, offset: number): number {
  let index = 0
  for (let displayed = 0; displayed < offset && index < text.length; displayed++, index++) {
    if (text[index] === '\r' && text[index + 1] === '\n') index++
  }
  return index
}

export function projectTextareaEdit(before: string, displayedAfter: string): string {
  const change = changeBetween(textareaText(before), displayedAfter)
  return (
    before.slice(0, modelOffset(before, change.from)) +
    change.insert +
    before.slice(modelOffset(before, change.to))
  )
}

export const textareaOffset = (text: string, offset: number) => textareaText(text.slice(0, offset)).length

/** Per-document, in-memory history shared by source/preview/fullscreen representations.
 * It never writes to the model by itself and never crosses a document/version boundary. */
export class EditorHistory {
  checkpoints?: { restore: (text: string) => EditorReceipt | undefined; changed: () => void }
  snapshot(): EditorReceipt | undefined {
    if (!undoDepth(this.state) && !redoDepth(this.state)) return
    return this.state.toJSON({ history: historyField }) as EditorReceipt
  }
  private readonly stateRef: ShallowRef<EditorState>
  private get state(): EditorState {
    return this.stateRef.value
  }
  private set state(value: EditorState) {
    this.stateRef.value = value
  }

  constructor(text = '') {
    this.stateRef = shallowRef(this.initialState(text))
  }

  private initialState(text: string) {
    const saved = this.checkpoints?.restore(text),
      extensions = editorExtensions()
    if (saved && saved.doc === text) {
      try {
        return EditorState.fromJSON(saved, { extensions }, { history: historyField })
      } catch {
        /* Discard only an incompatible optional editing trail. */
      }
    }
    return EditorState.create({ doc: text, extensions })
  }

  get text() {
    return this.state.doc.toString()
  }

  isPatchApplied(operation: PatchOperation): boolean {
    return hasDiagnosticReceipt(this.state.field(diagnosticReceiptField), operation)
  }

  reset(text: string) {
    this.state = this.initialState(text)
  }

  sync(text: string) {
    if (text !== this.text) this.reset(text)
  }

  select(selection?: TextSelection) {
    if (!selection) return
    const clamp = (n: number) => Math.max(0, Math.min(this.state.doc.length, n))
    this.state = this.state.update({
      selection: {
        anchor: clamp(selection.anchor),
        head: clamp(selection.head ?? selection.anchor),
      },
      annotations: Transaction.addToHistory.of(false),
    }).state
  }

  record(
    before: string,
    after: string,
    options: {
      isolated?: boolean
      selectionBefore?: TextSelection
      selectionAfter?: TextSelection
      userEvent?: string
      patchOperations?: readonly PatchOperation[]
    } = {},
  ) {
    if (before === after) return
    if (this.text === after) return
    this.sync(before)
    this.select(options.selectionBefore)
    const changes = changeBetween(before, after)
    const selection = options.selectionAfter ?? { anchor: changes.from + changes.insert.length }
    const diagnostic = diagnosticTransaction(
      before,
      after,
      options.patchOperations ?? [],
      this.state.field(diagnosticReceiptField),
    )
    this.state = this.state.update({
      changes: diagnostic?.changes ?? changes,
      selection,
      effects: diagnostic ? [diagnostic.effect] : [],
      userEvent: options.userEvent ?? 'input',
      annotations: options.isolated ? isolateHistory.of('full') : [],
    }).state
    this.checkpoints?.changed()
  }

  move(direction: Direction, currentText: string): TextEdit | undefined {
    if (currentText !== this.text) {
      this.reset(currentText)
      return
    }
    const before = this.state
    const command = direction === 'undo' ? undo : redo
    if (
      !command({
        state: before,
        dispatch: (tr) => {
          this.state = tr.state
        },
      })
    )
      return
    this.checkpoints?.changed()
    return { text: this.text, selection: this.selection(this.state.selection) }
  }

  private selection(selection: EditorSelection): TextSelection {
    return { anchor: selection.main.anchor, head: selection.main.head }
  }
}
