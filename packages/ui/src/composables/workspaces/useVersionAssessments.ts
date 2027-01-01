import { shallowRef, watch, type Ref } from 'vue'
import { hashText, type PromptRecord, type VersionAssessment } from '@prompt-optimizer/core'
import type { UseEvaluationReturn } from '../prompt/useEvaluation'
import type { AppServices } from '../../types/services'
import { exactAssessment } from '../../utils/version-assessment'
import type { PreviousDiagnosis } from '../prompt/useBasicPatchReview'

/** One scope per request. A manual draft is not attributed to the old immutable version. */
export function versionAssessments(options: {
  id: Readonly<Ref<string>>
  workspace?: Readonly<Ref<string>>
  origin: Readonly<Ref<string>>
  text: Readonly<Ref<string>>
  drafts?: Ref<VersionAssessment[]>
  persistDraft?: () => Promise<unknown>
  versions: Ref<PromptRecord[]>
  services: Ref<AppServices | null>
}) {
  const values = new Map<string, VersionAssessment>()
  const previous = shallowRef<PreviousDiagnosis>()
  const clearPrevious = () => { previous.value = undefined }
  const rememberPrevious = (result: VersionAssessment['result']) => {
    previous.value = {
      type: result.type as PreviousDiagnosis['type'],
      result: { ...result, patchPlan: [], improvements: [] },
      operations: [],
    }
  }
  const key = (entry: VersionAssessment) =>
    [entry.originHash, entry.contentHash, entry.versionId, entry.result.type].join(':')
  const capture = () => {
    const { id, origin, text, versions } = options
    const record = versions.value.find(
      (v) => v.id === id.value && v.optimizedPrompt === text.value && v.originalPrompt === origin.value,
    )
    const versionId = record?.id || 'draft:' + id.value
    return {
      origin: origin.value,
      versionId,
      save: async (target: string, entry: VersionAssessment) => {
        values.set(key(entry), entry)
        if (values.size > 64) values.delete(values.keys().next().value!)
        if (!record) {
          if (options.drafts) {
            options.drafts.value = [
              ...options.drafts.value.filter(
                (v) =>
                  v.versionId === entry.versionId &&
                  v.originHash === entry.originHash &&
                  v.contentHash === entry.contentHash &&
                  v.result.type !== entry.result.type,
              ),
              entry,
            ]
            await options.persistDraft?.()
          }
          return
        }
        const manager = options.services.value?.historyManager
        if (!(await manager?.saveAssessment?.(record.id, target, entry)))
          throw new Error('Assessment history write failed')
        const updated = versions.value.find((v) => v.id === record.id)
        if (updated)
          updated.metadata = {
            ...updated.metadata,
            assessments: { ...updated.metadata?.assessments, [entry.result.type]: entry },
          }
        if (typeof window !== 'undefined')
          window.dispatchEvent(new CustomEvent('prompt-optimizer:history-refresh'))
      },
    }
  }
  const promoteDraft = async (beforeId: string, exactText: string) => {
    const target = capture()
    if (target.versionId.startsWith('draft:') || options.text.value !== exactText) return
    for (const kind of ['prompt-only', 'prompt-iterate'] as const) {
      const expected = [hashText(target.origin), hashText(exactText), 'draft:' + beforeId, kind].join(':')
      const old = values.get(expected) ?? options.drafts?.value.find((v) => key(v) === expected)
      if (old) await target.save(exactText, { ...old, versionId: target.versionId })
    }
  }
  const bind = (evaluation: UseEvaluationReturn) => {
    const refresh = (reset: boolean) => {
      const { id, origin, text, versions } = options
      const record = versions.value.find(
        (v) => v.id === id.value && v.optimizedPrompt === text.value && v.originalPrompt === origin.value,
      )
      for (const kind of ['prompt-only', 'prompt-iterate'] as const) {
        const state = evaluation.state[kind]
        if (reset) evaluation.clearResult(kind, undefined, true)
        if (state.isEvaluating || !text.value) continue
        const idKey = record?.id || 'draft:' + id.value
        const expected = [hashText(origin.value), hashText(text.value), idKey, kind].join(':')
        const item =
          exactAssessment(record, kind) ??
          values.get(expected) ??
          options.drafts?.value.find((v) => key(v) === expected)
        if (!item || state.result === item.result) continue
        state.result = item.result
        state.targetFingerprint = item.targetFingerprint
        if (previous.value?.type === kind) clearPrevious()
      }
    }
    // Keep an old score for display only when the current output is unchanged and
    // its source is edited in the same workspace. Never hydrate it as fresh state.
    const restorePrevious = () => {
      if (previous.value || !options.text.value || !options.id.value) return
      if (evaluation.state['prompt-only'].result || evaluation.state['prompt-iterate'].result) return
      const record = options.versions.value.find(
        (v) => v.id === options.id.value && v.optimizedPrompt === options.text.value &&
          v.originalPrompt !== options.origin.value,
      )
      if (!record) return
      const item = [exactAssessment(record), exactAssessment(record, 'prompt-iterate')]
        .filter((entry): entry is VersionAssessment => !!entry)
        .sort((a, b) => b.evaluatedAt - a.evaluatedAt)[0]
      if (item) rememberPrevious(item.result)
    }
    const snapshot = () => [options.id.value, options.origin.value, options.text.value, options.workspace?.value] as const
    watch(snapshot, (next, old) => {
      const sameOutput = old && next[0] === old[0] && next[2] === old[2] &&
        next[3] === old[3] && !!next[2]
      if (sameOutput && next[1] !== old[1]) {
        const result = evaluation.state['prompt-iterate'].result ?? evaluation.state['prompt-only'].result
        if (result) rememberPrevious(result)
      } else {
        clearPrevious()
      }
      if (old && next[3] !== old[3]) values.clear()
      refresh(true)
      if (!old || sameOutput) restorePrevious()
    }, { flush: 'sync', immediate: true })
    watch(
      () => [evaluation.state['prompt-only'].result, evaluation.state['prompt-iterate'].result],
      (results, old) => {
        if (results.some((result, index) => result && result !== old[index])) clearPrevious()
      },
      { flush: 'sync' },
    )
    if (options.drafts) watch(options.drafts, () => refresh(false))
    watch(
      () => options.versions.value.map((v) => v.metadata?.assessments),
      () => {
        refresh(false)
        restorePrevious()
      },
    )
  }
  return { capture, bind, promoteDraft, previous, clearPrevious }
}
