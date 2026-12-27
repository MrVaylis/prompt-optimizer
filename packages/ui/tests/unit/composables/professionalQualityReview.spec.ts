import { describe, expect, it, vi } from 'vitest'
import type { EvaluationResponse, PatchOperation } from '@prompt-optimizer/core'
import {
  PROFESSIONAL_MAX_EVALUATIONS,
  runProfessionalQualityReview,
} from '../../../src/composables/prompt/professionalQualityReview'

const patch = (oldText: string, newText: string, rest: Partial<PatchOperation> = {}): PatchOperation => ({
  oldText,
  newText,
  op: 'replace',
  instruction: 'Точное исправление',
  ...rest,
})
const response = (overall: number, patchPlan: PatchOperation[] = []): EvaluationResponse => ({
  type: 'prompt-only',
  score: {
    overall,
    dimensions: [
      'goalClarity',
      'instructionCompleteness',
      'structuralExecutability',
      'ambiguityControl',
      'robustness',
    ].map((key) => ({ key, label: key, score: overall })),
  },
  improvements: [],
  summary: 'Оценка',
  patchPlan,
  metadata: { overallSource: 'weighted-dimensions' },
})

describe('Professional 90+ exact bounded review', () => {
  it('stops immediately on a valid score >=90 with no unnecessary calls or patches', async () => {
    const evaluate = vi.fn(async () => response(91, [patch('A', 'B')]))
    const apply = vi.fn(() => true)
    expect(
      await runProfessionalQualityReview({ initialText: 'A', evaluate, apply, isCurrent: () => true }),
    ).toMatchObject({ status: 'achieved', score: 91, evaluations: 1, applied: 0 })
    expect(evaluate).toHaveBeenCalledOnce()
    expect(apply).not.toHaveBeenCalled()
  })

  it('applies exactly one compatible operation at a time and evaluates the actual changed string', async () => {
    const evaluate = vi
      .fn()
      .mockResolvedValueOnce(response(65, [patch('missing', 'wrong'), patch('A', 'B'), patch('C', 'D')]))
      .mockResolvedValueOnce(response(85, [patch('C', 'D')]))
      .mockResolvedValueOnce(response(92))
    const apply = vi.fn(() => true)
    const result = await runProfessionalQualityReview({
      initialText: 'A C',
      evaluate,
      apply,
      isCurrent: () => true,
    })
    expect(result).toMatchObject({ status: 'achieved', score: 92, evaluations: 3, applied: 2 })
    expect(evaluate.mock.calls).toEqual([['A C'], ['B C'], ['B D']])
    expect(apply.mock.calls.map((call) => call.slice(0, 2))).toEqual([
      ['A C', 'B C'],
      ['B C', 'B D'],
    ])
  })

  it('stops at exhaustion without guessing the occurrence, changing the report or dropping variables', async () => {
    const text = 'A A {{name}}\n\n## Отчёт\r\nСохрани  12\r\n'
    const evaluate = vi.fn(async () =>
      response(83, [
        patch('A', 'B'),
        patch('Сохрани  12', '13'),
        patch('{{name}}', 'имя'),
        patch('A A', 'A A'),
        patch('missing', 'B'),
      ]),
    )
    const apply = vi.fn(() => true)
    expect(
      await runProfessionalQualityReview({ initialText: text, evaluate, apply, isCurrent: () => true }),
    ).toMatchObject({ status: 'exhausted', score: 83, evaluations: 1, applied: 0 })
    expect(apply).not.toHaveBeenCalled()
  })

  it('uses explicit valid occurrence but skips repeated patch and cycles', async () => {
    const evaluate = vi
      .fn()
      .mockResolvedValueOnce(response(70, [patch('A', 'B', { occurrence: 2 })]))
      .mockResolvedValueOnce(response(82, [patch('B', 'A'), patch('A', 'B', { occurrence: 2 })]))
    const apply = vi.fn(() => true)
    expect(
      await runProfessionalQualityReview({ initialText: 'A A', evaluate, apply, isCurrent: () => true }),
    ).toMatchObject({ status: 'exhausted', score: 82, evaluations: 2, applied: 1 })
    expect(apply).toHaveBeenCalledWith('A A', 'A B', expect.objectContaining({ occurrence: 2 }))
  })

  it('reports the chosen bounded budget, rather than claiming exhaustion, and never exceeds the hard limit', async () => {
    const evaluate = vi.fn(async (text: string) => response(70, [patch(text, text + '!')]))
    const apply = vi.fn(() => true)
    expect(
      await runProfessionalQualityReview({
        initialText: 'A',
        maxEvaluations: 3,
        evaluate,
        apply,
        isCurrent: () => true,
      }),
    ).toMatchObject({ status: 'limit', evaluations: 3, maxEvaluations: 3, applied: 2, score: 70 })
    expect(evaluate).toHaveBeenCalledTimes(3)
    evaluate.mockClear()
    apply.mockClear()
    expect(
      await runProfessionalQualityReview({
        initialText: 'A',
        maxEvaluations: 9999,
        evaluate,
        apply,
        isCurrent: () => true,
      }),
    ).toMatchObject({
      status: 'limit',
      evaluations: PROFESSIONAL_MAX_EVALUATIONS,
      applied: PROFESSIONAL_MAX_EVALUATIONS - 1,
    })
    expect(evaluate).toHaveBeenCalledTimes(PROFESSIONAL_MAX_EVALUATIONS)
  })

  it('reports real exhaustion at the budget boundary without applying an unevaluated final patch', async () => {
    const evaluate = vi
      .fn()
      .mockResolvedValueOnce(response(70, [patch('A', 'B')]))
      .mockResolvedValueOnce(response(85))
    const apply = vi.fn(() => true)
    expect(
      await runProfessionalQualityReview({
        initialText: 'A',
        maxEvaluations: 2,
        evaluate,
        apply,
        isCurrent: () => true,
      }),
    ).toMatchObject({ status: 'exhausted', evaluations: 2, applied: 1, score: 85 })
    expect(evaluate).toHaveBeenCalledTimes(2)
    expect(apply).toHaveBeenCalledOnce()
  })

  it('does not certify a reported or fallback 95 when the five-dimension weighted score is unavailable', async () => {
    const evaluate = vi.fn(async () => ({
      ...response(95, [patch('A', 'B')]),
      metadata: { overallSource: 'model-reported' as const },
    }))
    const apply = vi.fn(() => true)
    expect(
      await runProfessionalQualityReview({ initialText: 'A', evaluate, apply, isCurrent: () => true }),
    ).toMatchObject({ status: 'failed', score: null, evaluations: 1, applied: 0 })
    expect(apply).not.toHaveBeenCalled()
  })

  it('journals every exact candidate and returns the best observed version on regression or failure', async () => {
    const evaluate = vi
      .fn()
      .mockResolvedValueOnce(response(85, [patch('A', 'B')]))
      .mockResolvedValueOnce(response(72, [patch('B', 'C')]))
      .mockRejectedValueOnce(new Error('unavailable'))
    const updates: Array<number | null | undefined> = []
    const result = await runProfessionalQualityReview({
      initialText: 'A',
      evaluate,
      apply: () => true,
      prepare: async (text) => 'id-' + text,
      isCurrent: () => true,
      onProgress: (p) => {
        if (p.status === 'evaluating') updates.push(p.steps?.at(-1)?.score)
      },
    })
    expect(updates).toEqual([null, null, null])
    expect(result).toMatchObject({
      status: 'failed',
      bestVersionId: 'id-A',
      score: 85,
      steps: [
        { score: 85 },
        { previous: 85, score: 72, best: 85 },
        { previous: 72, score: null, status: 'failed' },
      ],
    })
  })

  it('tries targeted and full revisions without scoring no-ops, repeated candidates or damaged placeholders', async () => {
    const evaluate = vi.fn(async (text: string) =>
      text.includes('Final')
        ? response(92)
        : {
            ...response(74),
            improvements: ['Clarify the result', 'Preserve the placeholder'],
          },
    )
    const revise = vi.fn(async (text: string, _r: EvaluationResponse, method: string, note: string) =>
      method === 'rewrite'
        ? text.replace('Draft', 'Final')
        : note.startsWith('Preserve')
          ? text.replace('{{x}}', 'x')
          : text,
    )
    const result = await runProfessionalQualityReview({
      initialText: 'Draft {{x}}',
      evaluate,
      revise,
      maxEvaluations: 4,
      apply: () => true,
      applyRevision: () => true,
      isCurrent: () => true,
    })
    expect(evaluate.mock.calls.flat()).toEqual(['Draft {{x}}', 'Final {{x}}'])
    expect(revise.mock.calls.map((c) => c[2])).toEqual(['targeted', 'targeted', 'rewrite'])
    expect(result).toMatchObject({ status: 'achieved', score: 92, calls: 6, maxCalls: 8 })
  })

  it('extended fallback branches from an earlier best candidate and preserves its real parent and score', async () => {
    const evaluate = vi.fn(async (text: string) =>
      text === 'A'
        ? { ...response(89, [patch('A', 'B')]), improvements: ['Clarify'] }
        : text === 'B'
          ? response(70)
          : response(80),
    )
    const result = await runProfessionalQualityReview({
      initialText: 'A',
      maxEvaluations: 3,
      evaluate,
      prepare: async (text, _m, source) => {
        if (text === 'C') expect(source).toBe('id-A')
        return 'id-' + text
      },
      revise: async () => 'C',
      apply: () => true,
      applyRevision: () => true,
      isCurrent: () => true,
    })
    expect(result).toMatchObject({
      status: 'limit',
      bestVersionId: 'id-A',
      score: 89,
      steps: [{ score: 89 }, { previous: 89, score: 70 }, { previous: 89, score: 80 }],
    })
  })

  it('reserves an evaluation call before a targeted revision and enforces the combined budget', async () => {
    const revise = vi.fn(async (text: string) => text + '!')
    const evaluate = vi.fn(async () => ({ ...response(81), improvements: ['Clarify success'] }))
    const result = await runProfessionalQualityReview({
      initialText: 'A',
      maxEvaluations: 2,
      evaluate,
      revise,
      apply: () => true,
      applyRevision: () => true,
      isCurrent: () => true,
    })
    expect(result).toMatchObject({ status: 'limit', evaluations: 2, calls: 4, maxCalls: 4 })
    expect(result.steps?.map((s) => s.method)).toEqual(['professional', 'targeted'])
  })

  it('does not apply anything from a late completion after cancellation', async () => {
    let current = true
    let finish!: (value: EvaluationResponse) => void
    const evaluate = vi.fn(
      () =>
        new Promise<EvaluationResponse>((resolve) => {
          finish = resolve
        }),
    )
    const apply = vi.fn(() => true)
    const pending = runProfessionalQualityReview({
      initialText: 'A',
      evaluate,
      apply,
      isCurrent: () => current,
    })
    current = false
    finish(response(80, [patch('A', 'B')]))
    expect(await pending).toMatchObject({ status: 'cancelled', evaluations: 1, applied: 0 })
    expect(apply).not.toHaveBeenCalled()
  })
})
