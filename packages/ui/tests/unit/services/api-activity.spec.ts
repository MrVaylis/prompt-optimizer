import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import {
  createHistoryManager,
  createLLMService,
  createModelManager,
  createPreferenceService,
  createTemplateLanguageService,
  createTemplateManager,
  createTextAdapterRegistry,
  EvaluationService,
  MemoryStorageProvider,
  PromptService,
  type EvaluationRequest,
  type IPromptService,
  type StreamHandlers,
} from '@prompt-optimizer/core'
import ApiActivityJournal from '../../../src/components/common/ApiActivityJournal.vue'
import { createApiActivityJournal } from '../../../src/services/api-activity'

const secret = {
  token: 'SYNTHETIC_AuthKey_8fdf',
  model: 'SYNTHETIC_private_model_7f0b',
  url: 'https://journal-private.invalid',
  path: 'SYNTHETIC_local_path',
  prompt: 'SYNTHETIC_input_quoted',
  reasoning: 'SYNTHETIC_hidden_reasoning_4d6c',
  output: 'SYNTHETIC_output_private_673d',
  metadata: 'SYNTHETIC_provider_body_b8af',
}

async function makeRealServices() {
  const storage = new MemoryStorageProvider()
  const registry = createTextAdapterRegistry()
  const modelManager = createModelManager(storage)
  const templateManager = createTemplateManager(
    storage,
    createTemplateLanguageService(createPreferenceService(storage)),
  )
  const adapter = registry.getAdapter('deepseek')
  const model = adapter.getModels().find((model) => model.id === 'deepseek-flash')!
  await modelManager.addModel(secret.model, {
    id: secret.model,
    name: secret.model,
    enabled: true,
    providerMeta: adapter.getProvider(),
    modelMeta: model,
    connectionConfig: { apiKey: secret.token, baseURL: secret.url },
    paramOverrides: { ...model.defaultParameterValues },
  })
  const llm = createLLMService(modelManager, registry)
  const activity = createApiActivityJournal()
  const prompt = activity.observePromptService(
    new PromptService(modelManager, llm, templateManager, createHistoryManager(storage)),
  )
  const evaluation = activity.observeEvaluationService(
    new EvaluationService(llm, modelManager, templateManager),
  )
  return { ...activity, prompt, evaluation }
}

const promptRequest = {
  targetPrompt: '# Задача\n' + secret.prompt + '\n' + secret.path,
  optimizationMode: 'user' as const,
  templateId: 'user-prompt-professional',
  modelKey: secret.model,
}
const analysisRequest: EvaluationRequest = {
  type: 'prompt-only',
  target: { workspacePrompt: secret.prompt },
  evaluationModelKey: secret.model,
  mode: { functionMode: 'basic', subMode: 'user' },
  responseLocale: 'ru-RU',
}
function fakeSse(content: string): Response {
  // Synthetic response from a stubbed fetch, never attributed to a real provider.
  const chunks = [
    { choices: [{ index: 0, delta: { reasoning_content: secret.reasoning } }] },
    { choices: [{ index: 0, delta: { content } }] },
    { choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] },
  ].map(
    (data) =>
      'data: ' +
      JSON.stringify({
        id: secret.metadata,
        object: 'chat.completion.chunk',
        created: 1,
        model: secret.model,
        ...data,
      }) +
      '\n\n',
  )
  return new Response(chunks.join('') + 'data: [DONE]\n\n', {
    status: 200,
    headers: { 'content-type': 'text/event-stream', 'x-provider-private': secret.metadata },
  })
}

const callbacks = (): StreamHandlers => ({
  onToken: vi.fn(),
  onReasoningToken: vi.fn(),
  onComplete: vi.fn(),
  onError: vi.fn(),
})

function assertNoSecrets(value: unknown) {
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  for (const marker of Object.values(secret)) expect(text).not.toContain(marker)
}

describe('API activity journal', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('observes real prompt and evaluation services at the adapter and SDK boundary without storing inputs, outputs or reasoning', async () => {
    const { journal, prompt, evaluation } = await makeRealServices()
    const wrapper = mount(ApiActivityJournal, { props: { journal } })
    expect(wrapper.find('[data-testid="api-activity-journal"]').exists()).toBe(false)
    let release!: (response: Response) => void
    const transport = vi.fn<typeof fetch>(
      () =>
        new Promise((resolve) => {
          release = resolve
        }),
    )
    vi.stubGlobal('fetch', transport)

    const handlers = callbacks()
    const pending = prompt.optimizePromptStream(promptRequest, handlers)
    await vi.waitFor(() => expect(transport).toHaveBeenCalledTimes(1))
    await flushPromises()
    expect(journal.getRuns()[0]).toMatchObject({
      method: 'optimizePromptStream',
      operation: 'optimization',
      providerDispatchCount: 1,
      events: [{ phase: 'started' }, { phase: 'serviceDispatch' }, { phase: 'providerDispatch' }],
    })
    expect(wrapper.text()).toContain('Активных: 1')
    expect(wrapper.text()).toContain('Запрос передан адаптеру')
    expect(wrapper.get('button').attributes('disabled')).toBeDefined()
    assertNoSecrets(wrapper.html())
    assertNoSecrets(journal.getRuns())

    release(fakeSse(secret.output))
    await pending
    await flushPromises()
    expect(handlers.onError).not.toHaveBeenCalled()
    expect(handlers.onToken).toHaveBeenCalledWith(secret.output)
    expect(handlers.onReasoningToken).toHaveBeenCalledWith(secret.reasoning)
    expect(handlers.onComplete).toHaveBeenCalledOnce()
    expect(journal.getRuns()[0]?.events.map((event) => event.phase)).toEqual([
      'started',
      'serviceDispatch',
      'providerDispatch',
      'progress',
      'succeeded',
    ])
    expect(wrapper.text()).toContain('Результат получен')

    const analysisCallbacks = { onToken: vi.fn(), onComplete: vi.fn(), onError: vi.fn() }
    const analyzing = evaluation.evaluateStream(analysisRequest, analysisCallbacks)
    await vi.waitFor(() => expect(transport).toHaveBeenCalledTimes(2))
    release(
      fakeSse(
        JSON.stringify({
          score: { overall: 75, dimensions: [] },
          improvements: [secret.output],
          patchPlan: [],
          summary: secret.metadata,
        }),
      ),
    )
    await analyzing
    await flushPromises()
    expect(analysisCallbacks.onError).not.toHaveBeenCalled()
    expect(analysisCallbacks.onComplete).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'prompt-only', summary: secret.metadata }),
    )
    expect(journal.getRuns()).toHaveLength(2)
    expect(journal.getRuns()[0]).toMatchObject({
      method: 'evaluateStream',
      operation: 'analysis',
      terminal: 'succeeded',
      providerDispatchCount: 1,
    })
    expect(journal.getRuns()[0]?.events.map((event) => event.phase)).toEqual([
      'started',
      'serviceDispatch',
      'providerDispatch',
      'progress',
      'succeeded',
    ])
    expect(wrapper.text()).toContain('Анализ промпта')
    assertNoSecrets(journal.getRuns())
    assertNoSecrets(wrapper.html())
    await wrapper.get('button').trigger('click')
    expect(journal.getRuns()).toEqual([])
    expect(wrapper.find('[data-testid="api-activity-journal"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('shows only allowlisted HTTP error status/category from the real evaluation failure path, not headers or body', async () => {
    const { journal, evaluation } = await makeRealServices()
    const wrapper = mount(ApiActivityJournal, { props: { journal } })
    // Existing service diagnostic logs are separate from the activity journal.
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const transport = vi.fn<typeof fetch>(
      async () =>
        new Response(
          JSON.stringify({
            error: { message: secret.metadata + secret.token + secret.url, type: 'invalid_api_key' },
          }),
          {
            status: 401,
            headers: { 'content-type': 'application/json', 'x-provider-secret': secret.metadata },
          },
        ),
    )
    vi.stubGlobal('fetch', transport)
    const handlers = { onToken: vi.fn(), onComplete: vi.fn(), onError: vi.fn() }
    await evaluation.evaluateStream(analysisRequest, handlers)
    await flushPromises()
    expect(transport).toHaveBeenCalledOnce()
    expect(handlers.onError).toHaveBeenCalled()
    expect(handlers.onComplete).not.toHaveBeenCalled()
    expect(journal.getRuns()[0]).toMatchObject({
      terminal: 'failed',
      failure: { kind: 'authentication', httpStatus: 401 },
      providerDispatchCount: 1,
    })
    expect(journal.getRuns()[0]?.events.filter((event) => event.phase === 'failed')).toHaveLength(1)
    expect(wrapper.text()).toContain('Ошибка доступа · HTTP 401')
    assertNoSecrets(journal.getRuns())
    assertNoSecrets(wrapper.html())
    wrapper.unmount()
  })

  it('keeps concurrent runs separate, records cancellation without forged success, and ignores repeated terminal callbacks', async () => {
    const activity = createApiActivityJournal()
    const streamHandlers: StreamHandlers[] = []
    const completions: (() => void)[] = []
    const delegate = {
      optimizePromptStream: (_request: unknown, handlers: StreamHandlers) =>
        new Promise<void>((resolve) => {
          streamHandlers.push(handlers)
          completions.push(resolve)
        }),
    } as IPromptService
    const prompt = activity.observePromptService(delegate)
    const controller = new AbortController()
    const a = prompt.optimizePromptStream(promptRequest, { ...callbacks(), signal: controller.signal })
    const b = prompt.optimizePromptStream(promptRequest, callbacks())
    expect(activity.journal.getRuns()).toHaveLength(2)
    streamHandlers[0]?.onProviderDispatch?.()
    streamHandlers[0]?.onReasoningToken?.(secret.reasoning)
    expect(activity.journal.getRuns()[1]?.events.map((event) => event.phase)).toEqual([
      'started',
      'serviceDispatch',
      'providerDispatch',
    ])
    assertNoSecrets(activity.journal.getRuns())
    streamHandlers[1]?.onProviderDispatch?.()
    streamHandlers[1]?.onProviderDispatch?.()
    for (let n = 0; n < 1000; n++) streamHandlers[1]?.onToken(secret.output)
    controller.abort(new Error(secret.token))
    streamHandlers[0]?.onError(new Error(secret.metadata))
    await streamHandlers[0]?.onComplete({ content: secret.output, reasoning: secret.reasoning })
    completions[0]?.()
    await streamHandlers[1]?.onComplete({ content: secret.output })
    completions[1]?.()
    await Promise.all([a, b])
    const [later, earlier] = activity.journal.getRuns()
    expect(earlier).toMatchObject({ terminal: 'cancelled', providerDispatchCount: 1 })
    expect(earlier?.events.map((event) => event.phase)).toEqual([
      'started',
      'serviceDispatch',
      'providerDispatch',
      'cancelled',
    ])
    expect(later).toMatchObject({ terminal: 'succeeded', providerDispatchCount: 2 })
    expect(later?.events.filter((event) => event.phase === 'progress')).toHaveLength(1)
    assertNoSecrets(activity.journal.getRuns())
  })

  it('does not invoke a service for an already cancelled request', async () => {
    const activity = createApiActivityJournal()
    const delegate = vi.fn(async () => {})
    const prompt = activity.observePromptService({
      optimizePromptStream: delegate,
    } as unknown as IPromptService)
    const controller = new AbortController()
    controller.abort()
    await prompt.optimizePromptStream(promptRequest, { ...callbacks(), signal: controller.signal })
    expect(delegate).not.toHaveBeenCalled()
    expect(activity.journal.getRuns()[0]?.events.map((event) => event.phase)).toEqual([
      'started',
      'cancelled',
    ])
  })

  it('does not infer transport dispatch or successful completion from a service promise and caps recent records', async () => {
    const activity = createApiActivityJournal()
    const prompt = activity.observePromptService({
      optimizePromptStream: async () => {},
      optimizePrompt: async () => secret.output,
    } as IPromptService)
    await prompt.optimizePromptStream(promptRequest, callbacks())
    expect(activity.journal.getRuns()[0]).toMatchObject({ terminal: 'unconfirmed', providerDispatchCount: 0 })
    expect(activity.journal.getRuns()[0]?.events.map((event) => event.phase)).toEqual([
      'started',
      'serviceDispatch',
      'unconfirmed',
    ])
    const legacy = activity.observePromptService({
      optimizePromptStream: async (_request: unknown, handler: StreamHandlers) => {
        await handler.onComplete()
      },
    } as IPromptService)
    await legacy.optimizePromptStream(promptRequest, callbacks())
    expect(activity.journal.getRuns()[0]?.terminal).toBe('unconfirmed')
    for (let i = 0; i < 50; i++) expect(await prompt.optimizePrompt(promptRequest)).toBe(secret.output)
    expect(activity.journal.getRuns()).toHaveLength(16)
    expect(
      activity.journal
        .getRuns()
        .every((run) => run.terminal === 'succeeded' && run.providerDispatchCount === 0),
    ).toBe(true)
    assertNoSecrets(activity.journal.getRuns())
    expect(createApiActivityJournal().journal.getRuns()).toEqual([])
  })

  it('rejects arbitrary error fields and unknown names rather than printing their contents', async () => {
    const activity = createApiActivityJournal()
    const hostile = Object.assign(new Error(secret.output), {
      name: secret.model,
      status: secret.token,
      statusCode: secret.token,
      body: secret.metadata,
      stack: secret.path,
      request: { url: secret.url },
      response: { status: 401, headers: { Authorization: secret.token } },
    })
    const prompt = activity.observePromptService({
      optimizePromptStream: async (_request: unknown, handler: StreamHandlers) => {
        handler.onError(hostile)
        throw hostile
      },
    } as IPromptService)
    await expect(prompt.optimizePromptStream(promptRequest, callbacks())).rejects.toBe(hostile)
    expect(activity.journal.getRuns()[0]?.failure).toEqual({ kind: 'unknown' })
    assertNoSecrets(activity.journal.getRuns())
  })
})
