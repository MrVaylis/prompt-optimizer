import { vi, describe, beforeEach, it, expect, afterEach } from 'vitest'
import { EvaluationService } from '../../../src/services/evaluation/service'
import {
  EvaluationExecutionError,
  EvaluationValidationError,
  EvaluationModelError,
  EvaluationTemplateError,
} from '../../../src/services/evaluation/errors'
import type {
  CompareEvaluationRequest,
  EvaluationModeConfig,
  PromptIterateEvaluationRequest,
  PromptOnlyEvaluationRequest,
  ResultEvaluationRequest,
} from '../../../src/services/evaluation/types'

describe('EvaluationService', () => {
  let evaluationService: EvaluationService
  let mockLLMService: any
  let mockModelManager: any
  let mockTemplateManager: any

  const defaultModeConfig: EvaluationModeConfig = {
    functionMode: 'basic',
    subMode: 'system',
  }

  const mockEvaluationResult = JSON.stringify({
    score: {
      overall: 85,
      dimensions: [
        { key: 'clarity', label: 'Clarity', score: 90 },
        { key: 'structure', label: 'Structure', score: 80 },
      ],
    },
    improvements: ['Add more examples'],
    patchPlan: [
      {
        op: 'replace',
        oldText: 'Optimized prompt',
        newText: 'New section with better instructions',
        instruction: 'Clarify the expected output structure',
      },
    ],
    summary: 'Good prompt',
  })

  const createPromptOnlyRequest = (
    overrides: Partial<PromptOnlyEvaluationRequest> = {},
  ): PromptOnlyEvaluationRequest => ({
    type: 'prompt-only',
    target: {
      workspacePrompt: 'Optimized prompt',
    },
    evaluationModelKey: 'test-model',
    mode: defaultModeConfig,
    ...overrides,
  })

  const createPromptIterateRequest = (
    overrides: Partial<PromptIterateEvaluationRequest> = {},
  ): PromptIterateEvaluationRequest => ({
    type: 'prompt-iterate',
    target: {
      workspacePrompt: 'Optimized prompt',
    },
    iterateRequirement: 'Make it more concise',
    evaluationModelKey: 'test-model',
    mode: defaultModeConfig,
    ...overrides,
  })

  const createResultRequest = (
    overrides: Partial<ResultEvaluationRequest> = {},
  ): ResultEvaluationRequest => ({
    type: 'result',
    target: {
      workspacePrompt: 'Workspace prompt',
    },
    testCase: {
      id: 'tc-1',
      input: {
        kind: 'text',
        label: 'Test Input',
        content: 'Input',
      },
    },
    snapshot: {
      id: 'snap-1',
      label: 'A',
      testCaseId: 'tc-1',
      promptRef: { kind: 'workspace' },
      promptText: 'Executed prompt',
      output: 'Output',
    },
    evaluationModelKey: 'test-model',
    mode: defaultModeConfig,
    ...overrides,
  })

  const createCompareRequest = (
    overrides: Partial<CompareEvaluationRequest> = {},
  ): CompareEvaluationRequest => ({
    type: 'compare',
    target: {
      workspacePrompt: 'Workspace prompt',
    },
    testCases: [
      {
        id: 'tc-1',
        input: {
          kind: 'text',
          label: 'Shared Input',
          content: 'Input',
        },
      },
    ],
    snapshots: [
      {
        id: 'snap-1',
        label: 'A',
        testCaseId: 'tc-1',
        promptRef: { kind: 'workspace' },
        promptText: 'Prompt A',
        output: 'Output A',
      },
      {
        id: 'snap-2',
        label: 'B',
        testCaseId: 'tc-1',
        promptRef: { kind: 'version', version: 1 },
        promptText: 'Prompt B',
        output: 'Output B',
      },
    ],
    evaluationModelKey: 'test-model',
    mode: defaultModeConfig,
    ...overrides,
  })

  beforeEach(() => {
    mockLLMService = {
      sendMessage: vi.fn().mockResolvedValue(mockEvaluationResult),
      sendMessageStream: vi.fn(),
    }

    mockModelManager = {
      getModel: vi.fn().mockResolvedValue({ id: 'test-model', enabled: true }),
    }

    mockTemplateManager = {
      getTemplate: vi.fn().mockResolvedValue({
        id: 'evaluation-basic-system-prompt-only',
        content: [
          { role: 'system', content: 'You are an evaluator.' },
          {
            role: 'user',
            content:
              '{{workspacePrompt}}\n{{iterateRequirement}}\n{{testContent}}\n{{testResult}}\n{{#hasFocus}}Focus: {{focusBrief}}{{/hasFocus}}',
          },
        ],
      }),
    }

    evaluationService = new EvaluationService(mockLLMService, mockModelManager, mockTemplateManager)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('validateRequest', () => {
    it('passes validation with a valid prompt-only request', async () => {
      await expect(evaluationService.evaluate(createPromptOnlyRequest())).resolves.toBeDefined()
    })

    it('rejects prompt-only when workspacePrompt is empty', async () => {
      await expect(
        evaluationService.evaluate(
          createPromptOnlyRequest({
            target: { workspacePrompt: '' },
          }),
        ),
      ).rejects.toThrow(EvaluationValidationError)
    })

    it('passes validation with a valid prompt-iterate request', async () => {
      await expect(evaluationService.evaluate(createPromptIterateRequest())).resolves.toBeDefined()
    })

    it('rejects prompt-iterate when iterateRequirement is empty', async () => {
      await expect(
        evaluationService.evaluate(
          createPromptIterateRequest({
            iterateRequirement: '   ',
          }),
        ),
      ).rejects.toThrow(EvaluationValidationError)
    })

    it('allows omitted referencePrompt for result type', async () => {
      await expect(
        evaluationService.evaluate(
          createResultRequest({
            target: {
              workspacePrompt: 'Workspace prompt',
            },
          }),
        ),
      ).resolves.toBeDefined()
    })

    it('rejects compare when fewer than two snapshots are provided', async () => {
      await expect(
        evaluationService.evaluate(
          createCompareRequest({
            snapshots: [
              {
                id: 'snap-1',
                label: 'A',
                testCaseId: 'tc-1',
                promptRef: { kind: 'workspace' },
                promptText: 'Prompt A',
                output: 'Output A',
              },
            ],
          }),
        ),
      ).rejects.toThrow(EvaluationValidationError)
    })

    it('rejects when evaluationModelKey is empty', async () => {
      await expect(
        evaluationService.evaluate(
          createPromptOnlyRequest({
            evaluationModelKey: '',
          }),
        ),
      ).rejects.toThrow(EvaluationValidationError)
    })

    it('rejects when mode is missing', async () => {
      await expect(
        evaluationService.evaluate({
          ...createPromptOnlyRequest(),
          mode: undefined as any,
        }),
      ).rejects.toThrow(EvaluationValidationError)
    })

    it('rejects unknown evaluation type', async () => {
      await expect(
        evaluationService.evaluate({
          ...createPromptOnlyRequest(),
          type: 'unknown-type' as any,
        }),
      ).rejects.toThrow(EvaluationValidationError)
    })
  })

  describe('buildTemplateContext', () => {
    it('includes workspacePrompt only for prompt-only', async () => {
      await evaluationService.evaluate(createPromptOnlyRequest())

      expect(mockTemplateManager.getTemplate).toHaveBeenCalledWith('evaluation-basic-system-prompt-only')

      const sentMessages = mockLLMService.sendMessage.mock.calls[0][0]
      expect(sentMessages[1].content).toContain('Optimized prompt')
    })

    it('includes iterateRequirement and focus for prompt-iterate', async () => {
      await evaluationService.evaluate(
        createPromptIterateRequest({
          focus: {
            content: 'Need stricter output format',
            source: 'user',
            priority: 'highest',
          },
        }),
      )

      expect(mockTemplateManager.getTemplate).toHaveBeenCalledWith('evaluation-basic-system-prompt-iterate')

      const sentMessages = mockLLMService.sendMessage.mock.calls[0][0]
      expect(sentMessages[1].content).toContain('Make it more concise')
      expect(sentMessages[1].content).toContain('Need stricter output format')
    })

    it('does not render focus block when focus is absent', async () => {
      await evaluationService.evaluate(createPromptOnlyRequest())

      const sentMessages = mockLLMService.sendMessage.mock.calls[0][0]
      expect(sentMessages[1].content).not.toContain('Focus:')
    })
  })

  describe('getTemplateId', () => {
    it('generates the correct template ID for prompt-only', async () => {
      await evaluationService.evaluate(
        createPromptOnlyRequest({
          mode: { functionMode: 'pro', subMode: 'variable' },
        }),
      )

      expect(mockTemplateManager.getTemplate).toHaveBeenCalledWith('evaluation-pro-variable-prompt-only')
    })

    it('generates the correct template ID for prompt-iterate', async () => {
      await evaluationService.evaluate(
        createPromptIterateRequest({
          mode: { functionMode: 'basic', subMode: 'user' },
        }),
      )

      expect(mockTemplateManager.getTemplate).toHaveBeenCalledWith('evaluation-basic-user-prompt-iterate')
    })
  })

  describe('model validation', () => {
    it('throws EvaluationModelError when model is not found', async () => {
      mockModelManager.getModel.mockResolvedValue(null)

      await expect(
        evaluationService.evaluate(
          createPromptOnlyRequest({
            evaluationModelKey: 'non-existent-model',
          }),
        ),
      ).rejects.toThrow(EvaluationModelError)
    })
  })

  describe('template validation', () => {
    it('throws EvaluationTemplateError when template is not found', async () => {
      mockTemplateManager.getTemplate.mockResolvedValue(null)

      await expect(evaluationService.evaluate(createPromptOnlyRequest())).rejects.toThrow(
        EvaluationTemplateError,
      )
    })
  })

  describe('execution errors', () => {
    it('formats plain object provider errors without leaking [object Object]', async () => {
      mockLLMService.sendMessage.mockRejectedValueOnce({
        status: 429,
        body: {
          error: {
            message: 'rate limit exceeded',
          },
        },
      })

      try {
        await evaluationService.evaluate(createPromptOnlyRequest())
        throw new Error('Expected evaluation to fail')
      } catch (error) {
        expect(error).toBeInstanceOf(EvaluationExecutionError)
        expect((error as Error).message).toContain('HTTP 429')
        expect((error as Error).message).toContain('rate limit exceeded')
        expect((error as Error).message).not.toContain('[object Object]')
        expect((error as EvaluationExecutionError).params?.details).not.toContain('[object Object]')
      }
    })
  })

  describe('evaluateStream', () => {
    it('calls callbacks correctly for prompt-only', async () => {
      const onToken = vi.fn()
      const onComplete = vi.fn()
      const onError = vi.fn()

      mockLLMService.sendMessageStream.mockImplementation(
        async (_messages: any, _model: any, handlers: any) => {
          handlers.onToken('{"score":')
          handlers.onToken(
            '{"overall":85,"dimensions":[{"key":"test","label":"Test","score":85}]},"summary":"done","improvements":[],"patchPlan":[]}',
          )
          handlers.onComplete()
        },
      )

      await evaluationService.evaluateStream(createPromptOnlyRequest(), {
        onToken,
        onComplete,
        onError,
      })

      expect(onToken).toHaveBeenCalled()
      expect(onComplete).toHaveBeenCalled()
      expect(onError).not.toHaveBeenCalled()
    })

    it('calls onError for validation failure in prompt-iterate', async () => {
      const onToken = vi.fn()
      const onComplete = vi.fn()
      const onError = vi.fn()

      await evaluationService.evaluateStream(
        createPromptIterateRequest({
          iterateRequirement: '',
        }),
        {
          onToken,
          onComplete,
          onError,
        },
      )

      expect(onError).toHaveBeenCalled()
      expect(onToken).not.toHaveBeenCalled()
      expect(onComplete).not.toHaveBeenCalled()
    })
  })

  it('does not coerce malformed diagnostic operations into applicable replacements', async () => {
    const good = { op: 'replace', oldText: 'A', newText: 'B', instruction: 'fix', occurrence: 2 }
    mockLLMService.sendMessage.mockResolvedValueOnce(
      JSON.stringify({
        ...JSON.parse(mockEvaluationResult),
        patchPlan: [
          { ...good, occurrence: 1.5 },
          { ...good, occurrence: 0 },
          { ...good, occurrence: '2' },
          { ...good, op: 'unknown' },
          { ...good, newText: undefined },
          { ...good, oldText: 123 },
          good,
        ],
      }),
    )
    expect((await evaluationService.evaluate(createPromptOnlyRequest({ target: { workspacePrompt: 'A A' } }))).patchPlan).toEqual([good])
  })

  it('deduplicates equivalent edits before the five-entry limit without discarding distinct occurrences or alternatives', async () => {
    const first = { op: 'replace', oldText: 'A', newText: 'B', instruction: 'first' }
    const second = { ...first, occurrence: 2, instruction: 'different location' }
    const alternative = { ...first, newText: 'C', instruction: 'alternative' }
    const third = { ...first, oldText: 'D', newText: 'E' }
    const fourth = { ...first, oldText: 'F', newText: 'G' }
    const extra = { ...first, oldText: 'H', newText: 'I' }
    mockLLMService.sendMessage.mockResolvedValueOnce(
      JSON.stringify({
        ...JSON.parse(mockEvaluationResult),
        patchPlan: [
          first,
          { ...first },
          { ...first, occurrence: 1 },
          { ...first, instruction: 'duplicate' },
          { ...first },
          { ...first, oldText: 'unmatched' },
          { ...first, newText: first.oldText },
          { ...first, occurrence: 99 },
          second,
          alternative,
          third,
          fourth,
          extra,
        ],
      }),
    )
    expect((await evaluationService.evaluate(createPromptOnlyRequest({ target: { workspacePrompt: 'A A D F H' } }))).patchPlan).toEqual([
      first,
      second,
      alternative,
      third,
      fourth,
    ])
  })

  describe('evaluation response locale', () => {
    it.each([
      createPromptOnlyRequest(),
      createPromptIterateRequest(),
      createResultRequest(),
      createCompareRequest(),
    ])('requests Russian explanations without altering $type evidence or patches', async (request) => {
      const original = JSON.parse(mockEvaluationResult)
      await evaluationService.evaluate(request)
      const [legacyMessages] = mockLLMService.sendMessage.mock.calls[0]
      const response = await evaluationService.evaluate({ ...request, responseLocale: 'ru-RU' })
      const [russianMessages] = mockLLMService.sendMessage.mock.calls[1]
      expect(russianMessages[0].role).toBe('system')
      expect(russianMessages[0].content).toContain(legacyMessages[0].content)
      expect(russianMessages[0].content).toContain('пиши все пояснения оценки по-русски')
      expect(russianMessages[0].content).toContain('patchPlan[].oldText воспроизводи дословно')
      expect(russianMessages[0].content).toContain('сохраняй требуемый язык редактируемого промпта')
      expect(russianMessages.slice(1)).toEqual(legacyMessages.slice(1))
      expect(response.score.overall).toBe(original.score.overall)
      if (request.type === 'prompt-only' || request.type === 'prompt-iterate') {
        expect(response.patchPlan).toEqual(original.patchPlan)
      }
      await evaluationService.evaluate({ ...request, responseLocale: 'zh-CN' })
      expect(mockLLMService.sendMessage.mock.calls[2][0]).toEqual(legacyMessages)
    })

    it('passes the same locale to streaming requests and parses the original JSON contract', async () => {
      const onComplete = vi.fn(),
        onError = vi.fn()
      const russian = JSON.stringify({
        ...JSON.parse(mockEvaluationResult),
        summary: 'Уточните результат.',
        improvements: ['Добавьте формат результата.'],
      })
      mockLLMService.sendMessageStream.mockImplementation(
        async (_messages: unknown, _model: unknown, handlers: any) => {
          handlers.onToken(russian)
          handlers.onComplete()
        },
      )
      await evaluationService.evaluateStream(createPromptOnlyRequest({ responseLocale: 'ru-RU' }), {
        onToken: vi.fn(),
        onComplete,
        onError,
      })
      expect(mockLLMService.sendMessageStream.mock.calls[0][0][0].content).toContain('Язык ответа (ru-RU)')
      expect(onError).not.toHaveBeenCalled()
      expect(onComplete).toHaveBeenCalledWith(
        expect.objectContaining({
          summary: 'Уточните результат.',
          improvements: ['Добавьте формат результата.'],
          patchPlan: JSON.parse(mockEvaluationResult).patchPlan,
        }),
      )
    })
  })

  describe('prompt design scoring', () => {
    const strongCore = {
      goalClarity: 100,
      instructionCompleteness: 100,
      structuralExecutability: 100,
      ambiguityControl: 0,
      robustness: 0,
    }
    const rows = Object.entries(strongCore).map(([key, score]) => ({ key, score }))

    it.each([
      createPromptOnlyRequest(),
      createPromptIterateRequest({ mode: { functionMode: 'pro', subMode: 'system' } }),
    ])('weights $type dimensions independently of model overall, labels and order', async (request) => {
      mockLLMService.sendMessage.mockResolvedValueOnce(
        JSON.stringify({
          score: { overall: 23, dimensions: [...rows].reverse() },
        }),
      )
      const result = await evaluationService.evaluate(request)
      expect(result.score.overall).toBe(75)
      expect(result.metadata).toMatchObject({ overallSource: 'weighted-dimensions', modelOverall: 23 })
      expect(result.score.dimensions.map((d) => d.score)).toEqual([...rows].reverse().map((d) => d.score))
    })

    it('uses the same weighted score on the streaming entry point', async () => {
      const onComplete = vi.fn()
      const onError = vi.fn()
      mockLLMService.sendMessageStream.mockImplementation(
        async (
          _messages: unknown,
          _model: unknown,
          handlers: { onToken: (s: string) => void; onComplete: () => void },
        ) => {
          handlers.onToken(JSON.stringify({ score: { overall: 23, dimensions: strongCore } }))
          handlers.onComplete()
        },
      )
      await evaluationService.evaluateStream(createPromptOnlyRequest(), {
        onToken: vi.fn(),
        onComplete,
        onError,
      })
      expect(onError).not.toHaveBeenCalled()
      expect(onComplete).toHaveBeenCalledWith(
        expect.objectContaining({
          score: expect.objectContaining({ overall: 75 }),
          metadata: expect.objectContaining({ overallSource: 'weighted-dimensions', modelOverall: 23 }),
        }),
      )
    })

    it.each([
      [0, 0, 0],
      [100, 100, 100],
      [0, 100, 25],
      [0, 2, 1],
    ])(
      'rounds and preserves endpoints for primary=%i, secondary=%i',
      async (primary, secondary, expected) => {
        const dimensions = {
          goalClarity: primary,
          instructionCompleteness: primary,
          structuralExecutability: primary,
          ambiguityControl: secondary,
          robustness: secondary,
        }
        mockLLMService.sendMessage.mockResolvedValueOnce(JSON.stringify({ score: { dimensions } }))
        const result = await evaluationService.evaluate(createPromptOnlyRequest())
        expect(result.score.overall).toBe(expected)
        expect(result.metadata?.overallSource).toBe('weighted-dimensions')
        expect(result.metadata?.modelOverall).toBeUndefined()
      },
    )

    it.each([
      { description: 'missing', dimensions: rows.slice(0, -1) },
      { description: 'duplicate', dimensions: [...rows.slice(0, -1), rows[0]] },
      { description: 'conflicting key alias', dimensions: [{ ...rows[0], name: 'other' }, ...rows.slice(1)] },
      {
        description: 'conflicting score alias',
        dimensions: { ...strongCore, robustness: { score: 0, value: 100 } },
      },
      { description: 'unknown', dimensions: [...rows.slice(0, -1), { key: 'other', score: 50 }] },
      { description: 'extra invalid entry', dimensions: [...rows, null] },
      { description: 'clamped score', dimensions: { ...strongCore, robustness: 101 } },
      { description: 'partially numeric string', dimensions: { ...strongCore, robustness: '80 points' } },
    ])('keeps the existing model fallback for $description', async ({ dimensions }) => {
      mockLLMService.sendMessage.mockResolvedValueOnce(JSON.stringify({ score: { overall: 23, dimensions } }))
      const result = await evaluationService.evaluate(createPromptOnlyRequest())
      expect(result.score.overall).toBe(23)
      expect(result.metadata?.overallSource).toBe('model-reported')
    })

    it('uses the existing arithmetic fallback for an incomplete rubric without overall', async () => {
      mockLLMService.sendMessage.mockResolvedValueOnce(
        JSON.stringify({ score: { dimensions: rows.slice(0, 4) } }),
      )
      const result = await evaluationService.evaluate(createPromptOnlyRequest())
      expect(result.score.overall).toBe(75)
      expect(result.metadata?.overallSource).toBe('dimension-mean')
    })

    it.each([
      createResultRequest(),
      createCompareRequest(),
      createPromptOnlyRequest({ mode: { functionMode: 'video', subMode: 'create' } }),
      createPromptOnlyRequest({ mode: { functionMode: 'image', subMode: 'text2image' } }),
    ])('leaves non-text-design $type / $mode.functionMode scores untouched', async (request) => {
      mockLLMService.sendMessage.mockResolvedValueOnce(
        JSON.stringify({ score: { overall: 23, dimensions: strongCore } }),
      )
      const result = await evaluationService.evaluate(request)
      expect(result.score.overall).toBe(23)
      expect(result.metadata?.overallSource).toBeUndefined()
    })
  })

  describe('parse robustness', () => {
    const baseRequest = createPromptOnlyRequest()

    it('parses JSON inside a fenced code block without a language tag', async () => {
      mockLLMService.sendMessage.mockResolvedValueOnce(
        `Here is the result:\n\n\`\`\`\n${mockEvaluationResult}\n\`\`\`\n`,
      )

      const res = await evaluationService.evaluate(baseRequest)
      expect(res.score.overall).toBe(85)
      expect(res.score.dimensions.length).toBeGreaterThan(0)
    })

    it('locates nested payloads that contain a score field', async () => {
      mockLLMService.sendMessage.mockResolvedValueOnce(
        JSON.stringify({
          evaluation: JSON.parse(mockEvaluationResult),
        }),
      )

      const res = await evaluationService.evaluate(baseRequest)
      expect(res.score.overall).toBe(85)
    })

    it('accepts dimensions as an object map', async () => {
      mockLLMService.sendMessage.mockResolvedValueOnce(
        JSON.stringify({
          score: {
            overall: 80,
            dimensions: {
              goalAchievement: 90,
              outputQuality: 70,
            },
          },
          improvements: [],
          patchPlan: [],
          summary: 'OK',
        }),
      )

      const res = await evaluationService.evaluate(baseRequest)
      expect(res.score.overall).toBe(80)
      expect(res.score.dimensions.find((d) => d.key === 'goalAchievement')?.score).toBe(90)
      expect(res.score.dimensions.find((d) => d.key === 'outputQuality')?.score).toBe(70)
    })

    it('falls back to an overall-only dimension when dimensions are missing', async () => {
      mockLLMService.sendMessage.mockResolvedValueOnce(
        JSON.stringify({
          score: {
            overall: 88,
          },
          improvements: [],
          patchPlan: [],
          summary: 'OK',
        }),
      )

      const res = await evaluationService.evaluate(baseRequest)
      expect(res.score.overall).toBe(88)
      expect(res.score.dimensions).toHaveLength(1)
      expect(res.score.dimensions[0].key).toBe('overall')
    })

    it('extracts overall score from plain text when JSON parsing fails', async () => {
      mockLLMService.sendMessage.mockResolvedValueOnce('Overall score: 85/100')

      const res = await evaluationService.evaluate(baseRequest)
      expect(res.score.overall).toBe(85)
      expect(res.metadata?.overallSource).toBe('text-fallback')
    })

    it.each([
      '采用 100 分制，缺少待评估的输出，无法打分。',
      '没有可评估的内容，以下是 3 点建议。',
      '还需 5 分钟，暂时无法评分。',
    ])('does not infer a score from Chinese prose: %s', async (content) => {
      mockLLMService.sendMessage.mockResolvedValueOnce(content)

      await expect(evaluationService.evaluate(baseRequest)).rejects.toThrow(
        /no valid score JSON or recognizable overall score/,
      )
    })

    it.each(['85 分（满分100）', '按 100 分制，最终得分为 85 分。', '85点'])(
      'finds a standalone score in %s',
      async (content) => {
        mockLLMService.sendMessage.mockResolvedValueOnce(content)

        const res = await evaluationService.evaluate(baseRequest)
        expect(res.score.overall).toBe(85)
      },
    )
  })
})
