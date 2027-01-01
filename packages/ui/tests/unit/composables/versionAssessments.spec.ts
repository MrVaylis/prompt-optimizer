import { describe, expect, it, vi } from 'vitest'
import { ref, nextTick } from 'vue'
import { hashText, type PromptRecord, type VersionAssessment } from '@prompt-optimizer/core'
import { bestAssessedVersion, exactAssessment } from '../../../src/utils/version-assessment'
import { versionAssessments } from '../../../src/composables/workspaces/useVersionAssessments'

const record = (id: string, text: string, score?: number) => {
  const r = {
    id,
    version: 1,
    chainId: 'c',
    originalPrompt: 'origin',
    optimizedPrompt: text,
    type: 'userOptimize',
    timestamp: 0,
    templateId: 'professional',
    modelKey: 'opt',
  } as PromptRecord
  if (score !== undefined)
    r.metadata = {
      assessments: {
        'prompt-only': {
          versionId: id,
          contentHash: hashText(text),
          originHash: hashText('origin'),
          runId: 'run-' + id,
          evaluatedAt: 1,
          modelKey: 'judge',
          configHash: 'cfg',
          targetFingerprint: id,
          result: {
            type: 'prompt-only',
            score: { overall: score, dimensions: [] },
            summary: text,
            improvements: [text],
            patchPlan: [],
            metadata: { overallSource: 'weighted-dimensions' },
          },
        },
      },
    }
  return r
}
describe('immutable workspace assessments', () => {
  it('selects measured 92 rather than latest 86 and excludes legacy and altered content', () => {
    const v = [record('1', 'A', 85), record('2', 'B', 92), record('3', 'C', 86), record('4', 'D')]
    expect(bestAssessedVersion(v)?.id).toBe('2')
    expect(exactAssessment(v[3])).toBeNull()
    v[1].optimizedPrompt += ' '
    expect(exactAssessment(v[1])).toBeNull()
    expect(bestAssessedVersion(v)?.id).toBe('3')
  })
  it('restores a scored exact draft and promotes iterate as well as prompt-only evidence', async () => {
    const versions = ref([record('V1', 'A')]),
      id = ref('V1'),
      text = ref('Edited')
    const entry = record('draft:V1', text.value, 88).metadata!.assessments!['prompt-only']!
    const second = { ...entry, result: { ...entry.result, type: 'prompt-iterate' as const } }
    const drafts = ref<VersionAssessment[]>([])
    const saveAssessment = vi.fn(async () => true)
    const options = {
      id,
      text,
      versions,
      origin: ref('origin'),
      drafts,
      services: ref({ historyManager: { saveAssessment } } as never),
    }
    const first = versionAssessments(options).capture()
    await first.save(text.value, entry)
    await first.save(text.value, second)
    expect(drafts.value).toHaveLength(2)
    const reloaded = versionAssessments(options)
    id.value = 'V2'
    versions.value.push(record('V2', text.value))
    await reloaded.promoteDraft('V1', text.value)
    expect(
      saveAssessment.mock.calls.map(
        (args) => (args as unknown as [string, string, VersionAssessment])[2].result.type,
      ),
    ).toEqual(['prompt-only', 'prompt-iterate'])
    expect(bestAssessedVersion(versions.value)?.id).toBe('V2')
  })
  it('shows the previous score after a source-only edit without restoring stale patches as current', () => {
    const versions = ref([record('V1', 'same output', 82)])
    const id = ref('V1'), text = ref('same output'), origin = ref('origin'), workspace = ref('one')
    const empty = () => ({
      isEvaluating: false,
      result: null as VersionAssessment['result'] | null,
      targetFingerprint: '',
    })
    const state = { 'prompt-only': empty(), 'prompt-iterate': empty() }
    const clearResult = vi.fn((type: keyof typeof state) => Object.assign(state[type], empty()))
    const ratings = versionAssessments({ id, text, origin, versions, workspace, services: ref(null) })
    ratings.bind({ state, clearResult } as never)
    expect(state['prompt-only'].result?.score.overall).toBe(82)

    origin.value = 'edited source'
    expect(state['prompt-only'].result).toBeNull()
    expect(ratings.previous.value?.result.score.overall).toBe(82)
    expect(ratings.previous.value?.operations).toEqual([])
    expect(ratings.previous.value?.result.improvements).toEqual([])
    expect(ratings.previous.value?.result.patchPlan).toEqual([])
    origin.value += ' again'
    expect(ratings.previous.value?.result.score.overall).toBe(82)

    origin.value = 'origin'
    expect(state['prompt-only'].result?.score.overall).toBe(82)
    expect(ratings.previous.value).toBeUndefined()
    origin.value = 'changed'
    expect(ratings.previous.value?.result.score.overall).toBe(82)
    workspace.value = 'another'
    expect(ratings.previous.value).toBeUndefined()
    expect(state['prompt-only'].result).toBeNull()
  })

  it('restores an immutable historical score only as previous after reopening the edited source', () => {
    const versions = ref([record('V1', 'same output', 82)])
    const id = ref('V1'), text = ref('same output'), origin = ref('edited source')
    const empty = () => ({
      isEvaluating: false,
      result: null as VersionAssessment['result'] | null,
      targetFingerprint: '',
    })
    const state = { 'prompt-only': empty(), 'prompt-iterate': empty() }
    const clearResult = vi.fn((type: keyof typeof state) => Object.assign(state[type], empty()))
    const ratings = versionAssessments({ id, text, origin, versions, services: ref(null) })
    ratings.bind({ state, clearResult } as never)
    expect(state['prompt-only'].result).toBeNull()
    expect(ratings.previous.value?.result.score.overall).toBe(82)
    text.value = 'different output'
    expect(ratings.previous.value).toBeUndefined()
  })

  it('restores V2 after V3 and reload, clears both diagnostics and ratings after editing and cannot inherit older evidence', async () => {
    const versions = ref([record('V2', 'two', 92), record('V3', 'three', 89), record('V4', 'legacy')])
    const id = ref('V3'),
      text = ref('three'),
      origin = ref('origin')
    const empty = () => ({
      isEvaluating: false,
      result: null as VersionAssessment['result'] | null,
      targetFingerprint: '',
    })
    const make = () => {
      const state = { 'prompt-only': empty(), 'prompt-iterate': empty() }
      const clearResult = vi.fn((type: keyof typeof state) => Object.assign(state[type], empty()))
      const ratings = versionAssessments({ id, text, origin, versions, services: ref(null) })
      ratings.bind({ state, clearResult } as never)
      return state['prompt-only']
    }
    const current = make()
    expect(current.result?.score.overall).toBe(89)
    id.value = 'V2'
    text.value = 'two'
    expect(current.result?.score.overall).toBe(92)
    expect(current.result?.improvements).toEqual(['two'])
    expect(make().result?.score.overall).toBe(92)
    text.value += ' '
    expect(current.result).toBeNull()
    id.value = 'V4'
    text.value = 'legacy'
    await nextTick()
    expect(current.result).toBeNull()
    origin.value = 'other'
    expect(current.result).toBeNull()
  })
})
