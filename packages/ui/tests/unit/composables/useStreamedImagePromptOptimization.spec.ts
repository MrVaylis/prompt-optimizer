import { effectScope, ref } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { IPromptService, OptimizationRequest } from '@prompt-optimizer/core'
import {
  buildSingleImageOptimizationRequest,
  useStreamedImagePromptOptimization,
} from '../../../src/composables/image/useStreamedImagePromptOptimization'
import { createImageOptimizationTimeouts } from '../../../src/composables/image/imageOptimizationTimeouts'

vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key }),
}))
vi.mock('../../../src/composables/ui/useToast', () => ({
  useToast: () => ({ warning: vi.fn(), success: vi.fn(), error: vi.fn() }),
}))

const scopes: ReturnType<typeof effectScope>[] = []
afterEach(() => {
  scopes.splice(0).forEach((scope) => scope.stop())
  vi.useRealTimers()
})

type Callback = Parameters<IPromptService['optimizePromptStream']>[1]
function setup(run: (callbacks: Callback) => Promise<void>, request?: () => OptimizationRequest) {
  const input = ref('source text'),
    model = ref('synthetic-model')
  const prompt = ref('previous'),
    reasoning = ref('previous reasoning'),
    version = ref('old'),
    optimizing = ref(false)
  const service = {
    optimizePromptStream: vi.fn(async (_request, callbacks: Callback) => run(callbacks)),
  } as unknown as IPromptService
  const persist = vi.fn(async (mayApply: () => boolean) => {
    if (!mayApply()) return false
    version.value = 'new'
    return true
  })
  const scope = effectScope()
  scopes.push(scope)
  const optimize = scope.run(() =>
    useStreamedImagePromptOptimization({
      service: () => service,
      request:
        request ??
        (() => ({
          optimizationMode: 'user',
          targetPrompt: input.value,
          templateId: 'template',
          modelKey: model.value,
        })),
      source: () => [input.value, model.value],
      prompt,
      reasoning,
      version,
      optimizing,
      persist,
    }),
  )!
  return { optimize, input, model, prompt, version, persist, optimizing, service, scope }
}

describe('streamed image optimization completion', () => {
  it('returns only the exact completed prompt after successful chain persistence', async () => {
    const s = setup(async (callbacks) => {
      callbacks.onToken('new ')
      callbacks.onToken('output')
      await callbacks.onComplete()
      // A repeated callback must not create another history record.
      await callbacks.onComplete()
    })
    expect(await s.optimize()).toBe('new output')
    expect(s.persist).toHaveBeenCalledTimes(1)
    expect(s.version.value).toBe('new')
    expect(s.optimizing.value).toBe(false)
  })
  it.each(['image/jpeg', ''])(
    'dispatches the exact single-image request and MIME fallback (%s)',
    async (mimeType) => {
      const s = setup(
        async (callbacks) => {
          callbacks.onToken('optimized image prompt')
          await callbacks.onComplete()
        },
        () =>
          buildSingleImageOptimizationRequest({
            targetPrompt: 'red apple',
            templateId: 'image-template',
            modelKey: 'image-model',
            b64: 'aW1hZ2U=',
            mimeType,
          }),
      )
      expect(await s.optimize()).toBe('optimized image prompt')
      expect(s.service.optimizePromptStream).toHaveBeenCalledExactlyOnceWith(
        {
          optimizationMode: 'user',
          targetPrompt: 'red apple',
          templateId: 'image-template',
          modelKey: 'image-model',
          inputImages: [{ b64: 'aW1hZ2U=', mimeType: mimeType || 'image/png' }],
        },
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      )
    },
  )
  it('ignores a stale response if source changes and is later restored', async () => {
    const s = setup(async (callbacks) => {
      callbacks.onToken('first')
      s.model.value = 'different'
      s.model.value = 'synthetic-model'
      expect(callbacks.signal?.aborted).toBe(true)
      callbacks.onToken(' stale')
      await callbacks.onComplete()
    })
    expect(await s.optimize()).toBeNull()
    expect(s.persist).not.toHaveBeenCalled()
  })
  it('does not replace a manual output edit or analyze its text', async () => {
    const s = setup(async (callbacks) => {
      callbacks.onToken('first')
      s.prompt.value = 'manual edit'
      callbacks.onToken(' stale')
      await callbacks.onComplete()
    })
    expect(await s.optimize()).toBeNull()
    expect(s.prompt.value).toBe('manual edit')
    expect(s.persist).not.toHaveBeenCalled()
  })
  it('does not return a partial provider stream without completion', async () => {
    const s = setup(async (callbacks) => {
      callbacks.onToken('partial')
    })
    expect(await s.optimize()).toBeNull()
    expect(s.persist).not.toHaveBeenCalled()
  })
  it('does not use a result after changing to another version mid-stream', async () => {
    const s = setup(async (callbacks) => {
      callbacks.onToken('first')
      s.version.value = 'different version'
      callbacks.onToken(' stale')
      await callbacks.onComplete()
    })
    expect(await s.optimize()).toBeNull()
    expect(s.persist).not.toHaveBeenCalled()
  })
})

describe('multi-image timeouts', () => {
  it('expires the first-token timer while no token arrives', () => {
    vi.useFakeTimers()
    const controller = new AbortController(),
      aborted = vi.fn()
    const timers = createImageOptimizationTimeouts(controller, 20, 100, aborted)
    vi.advanceTimersByTime(20)
    expect(controller.signal.aborted).toBe(true)
    expect(aborted).toHaveBeenCalledExactlyOnceWith('first-token-timeout')
    timers.dispose()
  })
  it('keeps the total deadline after a token and clears all timers on settlement', () => {
    vi.useFakeTimers()
    const controller = new AbortController(),
      aborted = vi.fn()
    const timers = createImageOptimizationTimeouts(controller, 20, 100, aborted)
    timers.received()
    vi.advanceTimersByTime(20)
    expect(controller.signal.aborted).toBe(false)
    vi.advanceTimersByTime(80)
    expect(aborted).toHaveBeenCalledExactlyOnceWith('total-timeout')
    timers.dispose()
    expect(vi.getTimerCount()).toBe(0)
  })
})
