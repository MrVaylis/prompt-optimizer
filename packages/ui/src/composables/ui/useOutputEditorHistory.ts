import { computed, watch, nextTick, type Ref } from 'vue'
import {
  EditorHistory,
  editorHistoryDirection,
  modelOffset,
  textareaText,
  textareaOffset,
  projectTextareaEdit,
  type TextSelection,
} from '../../utils/editor-history'

interface OutputEditorProps {
  content?: string
  editHistory?: EditorHistory
  mode: 'editable' | 'readonly'
}

/** Owns the editable output lifecycle, native textarea input/selection mapping,
 * and shared history used by both the normal and fullscreen source views. */
export function useOutputEditorHistory(
  props: OutputEditorProps,
  isStreaming: Readonly<Ref<boolean>>,
  updateContent: (value: string) => void,
) {
  const localHistory = new EditorHistory(props.content)
  const sourceHistory = computed(() => props.editHistory || localHistory)
  watch(
    () => props.content,
    (value) => {
      if (!props.editHistory) localHistory.sync(value || '')
    },
  )
  watch(
    () => [props.mode, isStreaming.value],
    () => {
      if (!props.editHistory) localHistory.reset(props.content || '')
    },
  )

  let pendingInput: { before: TextSelection; target: HTMLTextAreaElement; type: string } | undefined
  const textareaSelection = (el: HTMLTextAreaElement, text = sourceHistory.value.text): TextSelection => {
    const start = modelOffset(text, el.selectionStart),
      end = modelOffset(text, el.selectionEnd)
    return el.selectionDirection === 'backward' ? { anchor: end, head: start } : { anchor: start, head: end }
  }

  const handleTextareaSelection = (event: Event) => {
    if (event.target instanceof HTMLTextAreaElement && props.mode === 'editable') {
      sourceHistory.value.select(textareaSelection(event.target))
    }
  }

  const handleSourceInput = (value: string) => {
    const prior = sourceHistory.value.text
    const input = pendingInput
    // Browser normalized display value; retain untouched CRLF model spans.
    if (input) value = projectTextareaEdit(prior, value)
    if (prior !== value) {
      sourceHistory.value.record(prior, value, {
        selectionBefore: input?.before,
        selectionAfter: input && textareaSelection(input.target, value),
        isolated: !!input && /Paste|Drop|Replacement|Composition/.test(input.type),
        userEvent: input?.type.startsWith('delete') ? 'delete' : 'input.type',
      })
    }
    pendingInput = undefined
    updateContent(value)
  }

  const restoreTextarea = (direction: 'undo' | 'redo', target: HTMLTextAreaElement) => {
    const document = sourceHistory.value.text
    if (textareaText(document) !== target.value) {
      sourceHistory.value.reset(target.value)
      return
    }
    const result = sourceHistory.value.move(direction, document)
    if (!result) return
    updateContent(result.text)
    // Naive UI applies the model value in the next render; then restore the cursor.
    nextTick(() => {
      if (target.isConnected && target.value === textareaText(result.text)) {
        const { anchor, head = anchor } = result.selection
        target.setSelectionRange(
          textareaOffset(result.text, Math.min(anchor, head)),
          textareaOffset(result.text, Math.max(anchor, head)),
          anchor > head ? 'backward' : 'forward',
        )
      }
    })
  }
  const handleTextareaHistory = (event: KeyboardEvent) => {
    const direction = editorHistoryDirection(event)
    if (
      !direction ||
      props.mode !== 'editable' ||
      isStreaming.value ||
      !(event.target instanceof HTMLTextAreaElement)
    )
      return
    event.preventDefault()
    restoreTextarea(direction, event.target)
  }
  const handleBeforeInput = (event: InputEvent) => {
    if (!(event.target instanceof HTMLTextAreaElement) || props.mode !== 'editable' || isStreaming.value)
      return
    if (event.inputType === 'historyUndo' || event.inputType === 'historyRedo') {
      event.preventDefault()
      restoreTextarea(event.inputType === 'historyUndo' ? 'undo' : 'redo', event.target)
      return
    }
    pendingInput = { before: textareaSelection(event.target), target: event.target, type: event.inputType }
  }

  return {
    sourceHistory,
    handleTextareaSelection,
    handleSourceInput,
    handleTextareaHistory,
    handleBeforeInput,
  }
}
