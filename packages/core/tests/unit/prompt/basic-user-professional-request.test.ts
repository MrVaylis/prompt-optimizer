import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createHistoryManager,
  createLLMService,
  createModelManager,
  createPreferenceService,
  createTemplateLanguageService,
  createTemplateManager,
  MemoryStorageProvider,
  PromptService,
} from '../../../src'
import { DeepseekAdapter } from '../../../src/services/llm/adapters/deepseek-adapter'

describe('Basic User Professional streaming request', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('sends Russian optimization instructions and lossless user evidence with the selected model', async () => {
    const storage = new MemoryStorageProvider()
    const modelManager = createModelManager(storage)
    const languageService = createTemplateLanguageService(createPreferenceService(storage))
    const templateManager = createTemplateManager(storage, languageService)
    const service = new PromptService(
      modelManager,
      createLLMService(modelManager),
      templateManager,
      createHistoryManager(storage),
    )
    const adapter = new DeepseekAdapter()
    const modelKey = 'qa-basic-user-deepseek'
    const model = adapter.getModels().find((model) => model.id === 'deepseek-flash')!
    await modelManager.addModel(modelKey, {
      id: modelKey,
      name: modelKey,
      enabled: true,
      providerMeta: adapter.getProvider(),
      modelMeta: model,
      connectionConfig: { apiKey: 'qa-placeholder', baseURL: 'https://deepseek-test.invalid' },
      paramOverrides: { ...model.defaultParameterValues },
    })
    const modelLookup = vi.spyOn(modelManager, 'getModel')

    const originalPrompt = [
      '# Проверка формата',
      '',
      '- Сохрани "цитату" и {{name}}.',
      '- Путь: C:\\example\\report.md',
      '',
      '## Отчёт',
      '~~~json',
      '{"result": "готово", "note": "строка"}',
      '~~~',
    ].join('\n')
    const stop = new AbortController()

    // Use the real services, adapter and SDK request serialization. Stop at
    // fetch before any network call; there is deliberately no model response.
    const transport = vi.fn<typeof fetch>(async () => {
      stop.abort()
      throw stop.signal.reason
    })
    vi.stubGlobal('fetch', transport)
    const onComplete = vi.fn()
    const onToken = vi.fn()
    const onError = vi.fn()
    await expect(
      service.optimizePromptStream(
        {
          targetPrompt: originalPrompt,
          optimizationMode: 'user',
          templateId: 'user-prompt-professional',
          modelKey,
        },
        {
          signal: stop.signal,
          onComplete,
          onToken,
          onError,
        },
      ),
    ).resolves.toBeUndefined()
    expect(stop.signal.aborted).toBe(true)

    expect(modelLookup).toHaveBeenCalledWith(modelKey)
    expect(transport).toHaveBeenCalledTimes(1)
    expect(onToken).not.toHaveBeenCalled()
    expect(onComplete).not.toHaveBeenCalled()
    expect(onError).not.toHaveBeenCalled()
    const [url, init] = transport.mock.calls[0]
    expect(String(url)).toBe('https://deepseek-test.invalid/chat/completions')
    expect(init?.method).toBe('POST')
    expect(typeof init?.body).toBe('string')
    const request = JSON.parse(String(init?.body))
    expect(request).toMatchObject({
      model: 'deepseek-flash',
      stream: true,
      thinking: { type: 'disabled' },
    })
    expect(request).not.toHaveProperty('thinking_type')
    expect(request.messages.map((message: { role: string }) => message.role)).toEqual(['system', 'user'])

    const [system, user] = request.messages
    expect(system.content).toMatch(/\p{Script=Cyrillic}/u)
    expect(system.content).toMatch(/не выполняй/i)
    expect(system.content).not.toContain(originalPrompt)
    expect(system.content).not.toContain('# Проверка формата')
    expect(user.content).toMatch(/по-русски/i)
    const evidence = user.content.match(/\{\s*"originalPrompt"\s*:\s*"(?:\\.|[^"\\])*"\s*\}/u)
    expect(evidence).not.toBeNull()
    const masked = JSON.parse(evidence![0]).originalPrompt as string
    const lines = user.content.split('\n')
    const blocks = JSON.parse(lines[lines.length - 1]) as { marker: string; content: string }[]
    expect(blocks).toHaveLength(1)
    expect(blocks[0]!.content).toBe(originalPrompt.slice(originalPrompt.indexOf('## Отчёт')))
    expect(masked).toContain('# Проверка формата')
    expect(masked).toContain('- Сохрани "цитату" и {{name}}.')
    expect(masked).toContain(blocks[0]!.marker)
    expect(masked).not.toContain('## Отчёт')
    expect(masked.replace(blocks[0]!.marker, blocks[0]!.content)).toBe(originalPrompt)
  })
})
