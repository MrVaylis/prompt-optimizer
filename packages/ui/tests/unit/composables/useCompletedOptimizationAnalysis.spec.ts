import { effectScope, ref } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AppServices } from '../../../src/types/services'

const { preferences, warning } = vi.hoisted(() => ({
  preferences: { enabled: undefined as unknown, ready: undefined as unknown, initialize: vi.fn() },
  warning: vi.fn(),
}))
vi.mock('../../../src/composables/prompt/useAutoAnalyzePreference', () => ({
  useAutoAnalyzePreference: () => preferences,
}))
vi.mock('../../../src/composables/ui/useToast', () => ({ useToast: () => ({ warning }) }))
vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))

import { useCompletedOptimizationAnalysis } from '../../../src/composables/prompt/useCompletedOptimizationAnalysis'
const scopes: ReturnType<typeof effectScope>[] = []
afterEach(() => {
  scopes.splice(0).forEach((scope) => scope.stop())
  vi.clearAllMocks()
})

function setup() {
  const enabled = ref(true),
    ready = ref(true)
  preferences.enabled = enabled
  preferences.ready = ready
  preferences.initialize.mockResolvedValue(undefined)
  const prompt = ref('unchanged input'),
    version = ref('v0'),
    busy = ref(false)
  const owner = ref<symbol | null>(null)
  const clear = vi.fn(() => {
    owner.value = null
  })
  const cancel = vi.fn(() => {
    owner.value = null
  })
  const review = vi.fn(async () => {
    owner.value = Symbol('auto-review')
  })
  const scope = effectScope()
  scopes.push(scope)
  const helper = scope.run(() =>
    useCompletedOptimizationAnalysis({
      services: ref<AppServices | null>(null),
      prompt: () => prompt.value,
      dependencies: () => [version.value],
      isBusy: () => busy.value,
      clearPrevious: clear,
      reviewIdentity: () => owner.value,
      cancelReview: cancel,
      review,
    }),
  )!
  return { helper, prompt, version, busy, owner, enabled, ready, clear, cancel, review, scope }
}

describe('completion-triggered auto analysis', () => {
  it('only analyzes a committed explicit optimization exactly once', async () => {
    const { helper, prompt, version, review } = setup()
    prompt.value = 'hydration'
    version.value = 'version 1'
    await Promise.resolve()
    expect(review).not.toHaveBeenCalled()
    const ticket = helper.begin()
    prompt.value = 'new output'
    version.value = 'version 2'
    await Promise.all([helper.complete(ticket, prompt.value), helper.complete(ticket, prompt.value)])
    expect(review).toHaveBeenCalledTimes(1)
  })
  it('ignores canceled, mismatched and superseded outcomes', async () => {
    const { helper, prompt, review } = setup()
    await helper.complete(helper.begin(), null)
    await helper.complete(helper.begin(), 'old answer')
    const stale = helper.begin()
    helper.begin()
    await helper.complete(stale, prompt.value)
    expect(review).not.toHaveBeenCalled()
  })
  it('does not send after a version changes while loading preferences', async () => {
    const { helper, prompt, version, review } = setup()
    let resolve!: () => void
    preferences.initialize.mockReturnValueOnce(
      new Promise<void>((r) => {
        resolve = r
      }),
    )
    const pending = helper.complete(helper.begin(), prompt.value)
    version.value = 'other version'
    resolve()
    await pending
    expect(review).not.toHaveBeenCalled()
  })
  it('does not duplicate a manual evaluation completed while preferences were loading', async () => {
    const { helper, prompt, owner, review } = setup()
    let resolve!: () => void
    preferences.initialize.mockReturnValueOnce(
      new Promise<void>((r) => {
        resolve = r
      }),
    )
    const pending = helper.complete(helper.begin(), prompt.value)
    owner.value = Symbol('already completed manual evaluation')
    resolve()
    await pending
    expect(review).not.toHaveBeenCalled()
  })
  it('does not send when disabled, unconfirmed, busy or preference load fails', async () => {
    const { helper, prompt, review, ready, enabled, busy } = setup()
    enabled.value = false
    await helper.complete(helper.begin(), prompt.value)
    enabled.value = true
    ready.value = false
    await helper.complete(helper.begin(), prompt.value)
    ready.value = true
    busy.value = true
    await helper.complete(helper.begin(), prompt.value)
    busy.value = false
    preferences.initialize.mockRejectedValueOnce(new Error('read failed'))
    await helper.complete(helper.begin(), prompt.value)
    expect(review).not.toHaveBeenCalled()
    expect(warning).toHaveBeenCalledWith('autoAnalyze.unavailable')
  })
  it('cancels its own pending result when edited without clearing a newer manual review', async () => {
    const { helper, review, prompt, cancel, owner } = setup()
    let resolve!: () => void
    review.mockImplementationOnce(() => {
      owner.value = Symbol('auto')
      return new Promise<void>((r) => {
        resolve = r
      })
    })
    const pending = helper.complete(helper.begin(), prompt.value)
    await Promise.resolve()
    prompt.value = 'manual edit'
    expect(cancel).toHaveBeenCalledTimes(1)
    resolve()
    await pending
    await helper.complete(helper.begin(), prompt.value)
    owner.value = Symbol('manual')
    prompt.value = 'next edit'
    expect(cancel).toHaveBeenCalledTimes(1)
  })
  it('never sends a pending completion after disposal', async () => {
    const { helper, prompt, review, scope } = setup()
    let resolve!: () => void
    preferences.initialize.mockReturnValueOnce(
      new Promise<void>((r) => {
        resolve = r
      }),
    )
    const pending = helper.complete(helper.begin(), prompt.value)
    scope.stop()
    resolve()
    await pending
    expect(review).not.toHaveBeenCalled()
  })
})
