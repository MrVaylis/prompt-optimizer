import type { RunInput } from './runs'
import type { DesktopRun } from '../desktop-runs/repository'
import type { StreamHandlers } from '../llm/types'
import type { BusinessStage } from './services'
import { DesktopBusinessError, publicBusinessError } from './catalog'
import { jsonrepair } from 'jsonrepair'
import { extractBalancedJson, extractJsonFence } from '../../utils/json-response'
import type { IPreferenceService } from '../preference/types'
import { createVideoService } from '../video/service'
import type { VideoCapabilityMode, VideoParams, VideoReference } from '../video/types'
import { resolveVideoConfigModel, videoWireModel } from '../video-model/catalog'
import type { VideoModelConfig } from '../video-model/manager'

function abortableDelay(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) return Promise.reject(signal.reason)
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer)
      reject(signal?.reason)
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

export function extractReplicatedVideoPrompt(content: string): string {
  const trimmed = content.trim()
  const fenced = extractJsonFence(trimmed, { allowUnlabeled: true }).trim()
  if (!fenced.startsWith('{')) {
    return trimmed
  }
  const candidate = extractBalancedJson(fenced) ?? fenced
  try {
    const parsed = JSON.parse(candidate) as { prompt?: unknown }
    if (typeof parsed?.prompt === 'string' && parsed.prompt.trim()) return parsed.prompt.trim()
  } catch {
    try {
      const parsed = JSON.parse(jsonrepair(candidate)) as { prompt?: unknown }
      if (typeof parsed?.prompt === 'string' && parsed.prompt.trim()) return parsed.prompt.trim()
    } catch {
      /* Fall back to raw trimmed response text. */
    }
  }
  return trimmed
}

export async function performRun(
  stage: BusinessStage,
  kind: RunInput['kind'],
  request: Record<string, unknown>,
  handlers: StreamHandlers,
  state?: DesktopRun,
): Promise<unknown> {
  handlers.signal?.throwIfAborted()
  if (kind === 'extract-variables') {
    const service = await stage.service('variableExtraction')
    handlers.signal?.throwIfAborted()
    return service.extract(request)
  }
  if (kind === 'generate-variable-values') {
    const service = await stage.service('variableValues')
    handlers.signal?.throwIfAborted()
    return service.generate(request)
  }
  if (kind === 'model-list' || kind === 'model-test') {
    if (typeof request.modelKey !== 'string') throw new DesktopBusinessError('INVALID_MODEL_KEY')
    const service = await stage.service('llm')
    handlers.signal?.throwIfAborted()
    if (kind === 'model-list') return service.fetchModelList(request.modelKey)
    await service.testConnection(request.modelKey)
    return { connected: true }
  }
  if (kind === 'image-model-list' || kind === 'image-model-test') {
    const key = request.modelKey ?? request.configId
    if (typeof key !== 'string') throw new DesktopBusinessError('INVALID_MODEL_KEY')
    const config = (await (await stage.service('imageModels')).getConfig(key)) as {
      providerId: string
      connectionConfig: unknown
    } | null
    if (!config) throw new DesktopBusinessError('MODEL_NOT_FOUND')
    const service = await stage.service('image')
    handlers.signal?.throwIfAborted()
    return kind === 'image-model-list'
      ? service.getDynamicModels(config.providerId, config.connectionConfig)
      : service.testConnection(config)
  }
  if (kind === 'video-model-test') {
    const configId = request.configId ?? request.modelKey
    if (typeof configId !== 'string') throw new DesktopBusinessError('INVALID_MODEL_KEY')
    const preferences = (await stage.service('settings')) as unknown as IPreferenceService
    handlers.signal?.throwIfAborted()
    const videoService = createVideoService(preferences, (url, init) =>
      globalThis.fetch(url, init),
    )
    await videoService.testConnection(configId)
    return { connected: true }
  }
  if (kind === 'video-understand') {
    if (typeof request.modelKey !== 'string') throw new DesktopBusinessError('INVALID_MODEL_KEY')
    const customPrompt =
      typeof request.prompt === 'string' && request.prompt.trim() ? request.prompt : undefined
    let prompt = customPrompt
    if (!prompt) {
      const tpl = (await (
        await stage.service('templates')
      ).getTemplate('video-prompt-from-reference')) as {
        content: string | Array<{ content: string }>
      }
      prompt = typeof tpl.content === 'string' ? tpl.content : (tpl.content[0]?.content ?? '')
    }
    const llm = await stage.service('llm')
    handlers.signal?.throwIfAborted()
    const response = (await llm.sendVideoUnderstanding(
      { prompt, video: request.video },
      request.modelKey,
    )) as { content?: string }
    const text = String(response?.content ?? '')
    return customPrompt ? text : extractReplicatedVideoPrompt(text)
  }
  if (kind === 'video') {
    const configId = (request.configId ?? request.modelKey) as string
    const preferences = (await stage.service('settings')) as unknown as IPreferenceService
    const saved = (await (
      await stage.service('videoModels')
    ).getConfig(configId)) as VideoModelConfig
    const effective =
      typeof request.modelId === 'string'
        ? resolveVideoConfigModel(saved, request.modelId)
        : saved
    if (!effective) throw new DesktopBusinessError('MODEL_NOT_FOUND')
    const wireModel = videoWireModel(effective)
    const identity = {
      providerId: effective.providerId,
      modelId: effective.modelId,
      configModelId: saved.modelId,
      model: wireModel,
    }
    const videoService = createVideoService(preferences, (url, init) =>
      globalThis.fetch(url, init),
    )
    const references = Array.isArray(request.references)
      ? (request.references as VideoReference[])
      : []
    const params =
      request.params && typeof request.params === 'object' && !Array.isArray(request.params)
        ? (request.params as VideoParams)
        : {}
    const taskId = await videoService.create(
      {
        model: wireModel,
        modelId: effective.modelId,
        configModelId: saved.modelId,
        providerId: effective.providerId,
        capabilityMode: request.capabilityMode as VideoCapabilityMode | undefined,
        prompt: request.prompt as string,
        params,
        references,
        configId,
        baseURL: effective.baseURL,
      },
      handlers.signal,
    )
    let finished = false
    const onAbort = () => {
      if (!finished)
        void videoService.cancel(taskId, configId, effective.baseURL, identity).catch(() => {})
    }
    handlers.signal?.addEventListener('abort', onAbort, { once: true })
    try {
      // A cancellation during create predates this listener and the provider task ID.
      if (handlers.signal?.aborted) onAbort()
      const delays = [200, 500, 1000, 2000]
      let attempt = 0
      while (true) {
        handlers.signal?.throwIfAborted()
        const waitMs = delays[Math.min(attempt++, delays.length - 1)]
        await abortableDelay(waitMs, handlers.signal)
        handlers.signal?.throwIfAborted()
        const result = await videoService.query(taskId, configId, effective.baseURL, identity)
        handlers.signal?.throwIfAborted()
        if (state) state.partial = result.status
        if (result.status === 'succeeded') {
          finished = true
          return {
            taskId: result.id,
            status: result.status,
            videoUrl: result.videoUrl,
            expiresAt: result.expiresAt,
            usage: result.usage,
          }
        }
        if (result.status === 'cancelled') {
          finished = true
          throw new DesktopBusinessError('RUN_CANCELLED')
        }
        if (result.status === 'failed' || result.status === 'expired') {
          finished = true
          throw new DesktopBusinessError(
            result.status === 'expired' ? 'VIDEO_TASK_EXPIRED' : 'VIDEO_GENERATION_FAILED',
          )
        }
      }
    } finally {
      finished = true
      handlers.signal?.removeEventListener('abort', onAbort)
    }
  }
  if (kind === 'image-understand') {
    if (typeof request.modelKey !== 'string') throw new DesktopBusinessError('INVALID_MODEL_KEY')
    const modelConfig = await (await stage.service('models')).getModel(request.modelKey)
    const imageUnderstanding = await stage.service('imageUnderstanding')
    handlers.signal?.throwIfAborted()
    await imageUnderstanding.understandStream({ ...request, modelConfig }, handlers)
    return undefined
  }
  if (kind === 'evaluate') {
    const service = await stage.service('evaluation')
    handlers.signal?.throwIfAborted()
    let output: unknown
    await service.evaluateStream(request, {
      ...handlers,
      onComplete: (result: unknown) => {
        output = result
      },
    })
    if (!output) throw new DesktopBusinessError('EVALUATION_RESULT_MISSING')
    return output
  }
  if (kind === 'image') {
    const service = await stage.service('image')
    handlers.signal?.throwIfAborted()
    return service.generate(request)
  }
  if (kind === 'test-batch') {
    const candidates = request.candidates
    if (!Array.isArray(candidates) || candidates.length < 2 || candidates.length > 4)
      throw new DesktopBusinessError('INVALID_CANDIDATES')
    const results = candidates.map((_, index) => ({
      id: String(index + 1),
      status: 'running',
      output: '',
      reasoning: '',
      error: undefined as DesktopRun['error'],
    }))
    if (state) state.output = results
    const cancel = () => {
      for (const result of results) if (result.status === 'running') result.status = 'cancelled'
    }
    handlers.signal?.addEventListener('abort', cancel, { once: true })
    if (handlers.signal?.aborted) cancel()
    try {
      await Promise.all(
        candidates.map(async (candidate, index) => {
          const result = results[index]
          function append(field: 'output' | 'reasoning', token: string) {
            handlers.signal?.throwIfAborted()
            if (result[field].length + token.length > 1024 * 1024)
              throw new DesktopBusinessError('OUTPUT_LIMIT_REACHED')
            result[field] += token
          }
          try {
            await performRun(stage, 'test', candidate, {
              ...handlers,
              onToken: (token) => append('output', token),
              onReasoningToken: (token) => append('reasoning', token),
            })
            handlers.signal?.throwIfAborted()
            result.status = 'succeeded'
          } catch (error) {
            result.status = handlers.signal?.aborted ? 'cancelled' : 'failed'
            result.error = publicBusinessError(error)
          }
        }),
      )
      return results
    } finally {
      handlers.signal?.removeEventListener('abort', cancel)
    }
  }
  const service = await stage.service('prompt')
  handlers.signal?.throwIfAborted()
  if (kind === 'optimize') await service.optimizePromptStream(request, handlers)
  else if (kind === 'optimize-message') await service.optimizeMessageStream(request, handlers)
  else if (kind === 'test-conversation')
    await service.testCustomConversationStream(request, handlers)
  else if (kind === 'test')
    await service.testPromptStream(
      request.systemPrompt ?? '',
      request.userPrompt ?? '',
      request.modelKey,
      handlers,
      request.inputImages,
    )
  else if (kind === 'iterate')
    await service.iteratePromptStream(
      request.originalPrompt,
      request.lastOptimizedPrompt,
      request.iterateInput,
      request.modelKey,
      handlers,
      request.templateId,
      request.contextData,
    )
  else throw new DesktopBusinessError('INVALID_RUN_KIND')
  return undefined
}
