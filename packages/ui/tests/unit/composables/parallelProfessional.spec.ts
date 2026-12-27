import { describe, it, expect, vi } from 'vitest'
import type {
  EvaluationResponse,
  IHistoryManager,
  PromptRecord,
  StreamHandlers,
  EvaluationStreamHandlers,
} from '@prompt-optimizer/core'
import {
  COLUMNS,
  PROFESSIONAL,
  archiveRun,
  bestRow,
  createRun,
  executeRun,
  receipt,
  replayRun,
} from '../../../src/composables/prompt/parallelProfessional'

const original = '  Rewrite this\nsource exactly.  '
const models = ['modelA', 'modelB', 'modelC', 'modelD']
function score(overall: number, weighted = true): EvaluationResponse {
  return {
    type: 'prompt-only',
    score: { overall, dimensions: [] },
    improvements: [],
    patchPlan: [],
    summary: '',
    metadata: { overallSource: weighted ? 'weighted-dimensions' : 'model-reported' },
  }
}
function gate<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}
const settle = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve()
}
function fixture() {
  const jobs = COLUMNS.map(() => ({
    opt: gate<void>(),
    eval: gate<void>(),
    oh: undefined as StreamHandlers | undefined,
    eh: undefined as EvaluationStreamHandlers | undefined,
  }))
  const run = createRun(original, [...models], 'common judge', 'ru-RU')
  const sources: string[] = [],
    evaluated: string[] = []
  const work = executeRun(
    run,
    {
      configHash: async (key) => 'fp:' + key,
      prompt: {
        async optimizePromptStream(req, cb) {
          expect(req.templateId).toBe(PROFESSIONAL)
          expect(req.optimizationMode).toBe('user')
          const job = jobs[models.indexOf(req.modelKey)]
          sources.push(req.targetPrompt)
          job.oh = cb
          await job.opt.promise
        },
      },
      evaluator: {
        async evaluateStream(req, cb) {
          if (req.type !== 'prompt-only') throw new Error('test execution is forbidden')
          expect(req.evaluationModelKey).toBe('common judge')
          expect(req.target.referencePrompt).toBe(original)
          evaluated.push(req.target.workspacePrompt)
          const job = jobs[models.indexOf(req.target.workspacePrompt)]
          job.eh = cb
          await job.eval.promise
        },
      },
    },
    vi.fn(),
  )
  function opt(i: number) {
    jobs[i].oh!.onToken(models[i])
    jobs[i].oh!.onComplete()
    jobs[i].opt.resolve()
  }
  function evaluate(i: number, value: number, valid = true) {
    jobs[i].eh!.onComplete(score(value, valid))
    jobs[i].eval.resolve()
  }
  return { jobs, run, work, sources, evaluated, opt, evaluate }
}
describe('parallel ordinary Professional', () => {
  it('starts all four before any completion and ranks exact independently evaluated texts, not fallback or completion order', async () => {
    const f = fixture()
    await settle()
    expect(f.sources).toEqual(Array(4).fill(original))
    for (const i of [3, 0, 2, 1]) f.opt(i)
    await settle()
    expect(f.evaluated).toEqual([models[3], models[0], models[2], models[1]])
    f.evaluate(3, 99, false)
    f.evaluate(2, 89)
    f.evaluate(1, 89)
    f.evaluate(0, 70)
    await f.work.done
    expect(bestRow(f.run.rows)?.id).toBe('B')
    expect(f.run.rows[3].stage).toBe('unscored')
    expect(f.sources.length + f.evaluated.length).toBe(8)
  })
  it('one rejection, a partial optimization and an evaluation failure do not taint a successful sibling', async () => {
    const f = fixture()
    await settle()
    f.jobs[0].oh!.onToken('partial')
    f.jobs[0].oh!.onError(new Error('fail'))
    f.jobs[0].opt.resolve()
    f.jobs[1].oh!.onToken('no completion')
    f.jobs[1].opt.resolve()
    f.opt(2)
    f.opt(3)
    await settle()
    f.jobs[2].eh!.onError(new Error('fail'))
    f.jobs[2].eval.resolve()
    f.evaluate(3, 0)
    await f.work.done
    expect(f.run.rows.map((r) => r.stage)).toEqual(['optError', 'optError', 'evalError', 'scored'])
    expect(f.run.rows[2].text).toBe(models[2])
    expect(bestRow(f.run.rows)?.id).toBe('D')
    expect(f.evaluated).toEqual(models.slice(2))
  })
  it('aborts one or all actual streams and ignores late completions in both stages', async () => {
    const f = fixture()
    await settle()
    f.work.cancel('A')
    expect(f.jobs[0].oh!.signal!.aborted).toBe(true)
    f.opt(0)
    f.opt(1)
    f.opt(2)
    await settle()
    f.evaluate(2, 82)
    await settle()
    f.work.cancel()
    expect(f.jobs[1].eh!.signal!.aborted).toBe(true)
    expect(f.jobs[3].oh!.signal!.aborted).toBe(true)
    f.evaluate(1, 100)
    f.opt(3)
    await f.work.done
    expect(f.run.rows.map((r) => r.stage)).toEqual(['cancelled', 'cancelled', 'scored', 'cancelled'])
    expect(f.run.rows[0].text).toBe('')
    expect(f.run.rows[1].result).toBeUndefined()
    expect(bestRow(f.run.rows)?.id).toBe('C')
    expect(f.evaluated).toHaveLength(2)
  })
  it('archives deterministic siblings, provenance, assessment and reloads exact records only', async () => {
    const records: PromptRecord[] = []
    const manager = {
      async createNewChain(params: PromptRecord) {
        records.push({ ...params, version: 1, chainId: 'chain' })
        return { rootRecord: records[0], currentRecord: records[0] }
      },
      async addIteration(params: PromptRecord) {
        expect(params.previousId).toBe(records[0].id)
        expect(params.chainId).toBe('chain')
        records.push({ ...params, id: 'v' + (records.length + 1), version: records.length + 1 })
        return { rootRecord: records[0], currentRecord: records.at(-1) }
      },
      async saveAssessment(id: string, text: string, entry: any) {
        const r = records.find((r) => r.id === id)!
        expect(r.optimizedPrompt).toBe(text)
        expect(entry.versionId).toBe(id)
        expect(entry.configHash).toBe('fp:common judge')
        r.metadata!.assessments = { 'prompt-only': entry }
        return true
      },
      async getRecord(id: string) {
        return records.find((r) => r.id === id)
      },
    } as unknown as IHistoryManager
    const f = fixture()
    await settle()
    for (let i = 3; i >= 0; i--) f.opt(i)
    await settle()
    for (let i = 3; i >= 0; i--) f.evaluate(i, 70 + i)
    await f.work.done
    expect(await archiveRun(f.run, manager)).toBe(true)
    expect(records.map((r) => r.metadata?.parallelProfessional.column)).toEqual(COLUMNS)
    const pointer = receipt(f.run)
    expect(JSON.stringify(pointer)).not.toContain(original)
    expect(await replayRun(pointer, manager, 'other')).toBeUndefined()
    expect(bestRow((await replayRun(pointer, manager, original))!.rows)?.id).toBe('D')
    records[1].optimizedPrompt = 'different version'
    await expect(replayRun(pointer, manager, original)).rejects.toThrow('Stale')
  })
})
