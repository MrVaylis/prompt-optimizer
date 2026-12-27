import { ChangeSet, StateEffect, StateField, type ChangeDesc } from '@codemirror/state'
import { invertedEffects } from '@codemirror/commands'
import { toRaw } from 'vue'
import { applyPatchOperationsToText, type PatchOperation } from '@prompt-optimizer/core'

interface Receipt {
  operation: PatchOperation
  signature: string
  from: number
  to: number
}

const signature = (op: PatchOperation) =>
  JSON.stringify([op.op, op.oldText, op.newText, op.occurrence, op.instruction])

function mapReceipts(receipts: readonly Receipt[], changes: ChangeDesc): readonly Receipt[] {
  if (changes.empty || !receipts.length) return receipts
  return receipts.flatMap((receipt) => {
    let touched = false
    changes.iterChangedRanges((from, to) => {
      // A deletion has an empty post-image. Any edit at that exact site
      // invalidates its receipt; changes elsewhere must not.
      if (receipt.from === receipt.to) {
        touched ||= from <= receipt.from && to >= receipt.from
      } else if (from === to) {
        touched ||= from > receipt.from && from < receipt.to
      } else {
        touched ||= from < receipt.to && to > receipt.from
      }
    })
    if (touched) return []
    return [
      {
        ...receipt,
        from: changes.mapPos(receipt.from, 1),
        to: changes.mapPos(receipt.to, -1),
      },
    ]
  })
}

const setReceipts = StateEffect.define<readonly Receipt[]>()

export const diagnosticReceiptField = StateField.define<readonly Receipt[]>({
  create: () => [],
  update(receipts, tr) {
    // Undo/redo effects restore the exact prior transaction state. For
    // normal editor input, map the affected spans instead of guessing from
    // whether oldText or newText appears somewhere in the document.
    let restored: readonly Receipt[] | undefined
    for (const effect of tr.effects) {
      if (effect.is(setReceipts)) restored = effect.value
    }
    return restored ?? mapReceipts(receipts, tr.changes)
  },
})

export const diagnosticReceiptHistory = invertedEffects.of((tr) => {
  if (!tr.docChanged) return []
  const before = tr.startState.field(diagnosticReceiptField)
  if (!before.length && !tr.effects.some((effect) => effect.is(setReceipts))) return []
  return [setReceipts.of(before)]
})

export const hasDiagnosticReceipt = (receipts: readonly Receipt[], operation: PatchOperation) =>
  receipts.some(
    (receipt) => receipt.operation === toRaw(operation) && receipt.signature === signature(operation),
  )

/**
 * Verify the actual text transaction, replaying only the operations the caller
 * successfully applied. Keep their precise ranges and original identities;
 * a rejected/no-op operation, mismatch, or unrelated evaluation cannot hide
 * a suggestion. The resulting ChangeSet also preserves intervening receipts
 * for multi-operation edits rather than replacing one broad text span.
 */
export function diagnosticTransaction(
  before: string,
  after: string,
  operations: readonly PatchOperation[],
  startReceipts: readonly Receipt[],
) {
  if (!operations.length) return
  let text = before
  let changes = ChangeSet.empty(before.length)
  let receipts = startReceipts
  for (const operation of operations) {
    const result = applyPatchOperationsToText(text, operation)
    const range = result.report.range
    if (!result.ok || !range || result.text === text) return
    const insert = operation.newText ?? ''
    // Match the editor's LF separator configuration so literal CRLF
    // and other exact input characters survive the replacement.
    const step = ChangeSet.of({ ...range, insert }, text.length, '\n')
    receipts = [
      ...mapReceipts(receipts, step),
      {
        operation: toRaw(operation),
        signature: signature(operation),
        from: range.from,
        to: range.from + insert.length,
      },
    ]
    changes = changes.compose(step)
    text = result.text
  }
  if (text !== after) return
  return { changes, effect: setReceipts.of(receipts) }
}
