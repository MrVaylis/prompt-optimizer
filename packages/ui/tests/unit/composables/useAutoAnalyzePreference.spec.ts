import { describe, expect, it, vi } from 'vitest'
import { ref, shallowRef } from 'vue'
import { UI_SETTINGS_KEYS } from '@prompt-optimizer/core'
import type { AppServices } from '../../../src/types/services'
import { useAutoAnalyzePreference } from '../../../src/composables/prompt/useAutoAnalyzePreference'

const key = UI_SETTINGS_KEYS.AUTO_ANALYZE_OPTIMIZED_PROMPT

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function createServices(saved?: unknown) {
  const values = new Map<string, unknown>()
  if (saved !== undefined) values.set(key, saved)
  const preferenceService = {
    get: vi.fn(async (name: string, fallback: unknown) => (values.has(name) ? values.get(name) : fallback)),
    set: vi.fn(async (name: string, value: unknown) => {
      values.set(name, value)
    }),
  }
  const services = ref({ preferenceService } as unknown as AppServices)
  return { services, preferenceService, values }
}

describe('shared automatic analysis preference', () => {
  it('is fail-closed until a successful read and defaults to true only for a missing preference', async () => {
    const { services, preferenceService } = createServices()
    const first = useAutoAnalyzePreference(services)
    const second = useAutoAnalyzePreference(shallowRef(services.value))
    expect(first.enabled.value).toBe(false)
    expect(first.ready.value).toBe(false)
    await Promise.all([first.initialize(), second.initialize()])
    expect(preferenceService.get).toHaveBeenCalledExactlyOnceWith(key, 'true')
    expect(preferenceService.set).not.toHaveBeenCalled()
    expect(first.enabled.value).toBe(true)
    expect(second.enabled.value).toBe(true)
    expect(first.ready.value && second.ready.value).toBe(true)
  })

  it.each(['false', false])('honors an explicit stored opt-out %j after reopening', async (saved) => {
    const { services, values } = createServices(saved)
    const setting = useAutoAnalyzePreference(services)
    await setting.initialize()
    expect(setting.enabled.value).toBe(false)
    expect(setting.ready.value).toBe(true)
    await setting.setEnabled(true)
    expect(values.get(key)).toBe('true')
    await setting.setEnabled(false)
    expect(values.get(key)).toBe('false')
    const reopened = useAutoAnalyzePreference(createServices(values.get(key)).services)
    await reopened.initialize()
    expect(reopened.enabled.value).toBe(false)
    expect(reopened.ready.value).toBe(true)
  })

  it('does not silently enable analysis if services or reading are unavailable; recovers on a subsequent valid read', async () => {
    const services = shallowRef<AppServices | null>(null)
    const setting = useAutoAnalyzePreference(services)
    await expect(setting.initialize()).rejects.toThrow('unavailable')
    await expect(setting.setEnabled(true)).rejects.toThrow('unavailable')
    expect(setting.ready.value || setting.enabled.value).toBe(false)
    const source = createServices('false')
    services.value = source.services.value
    source.preferenceService.get.mockRejectedValueOnce(new Error('read failed'))
    await expect(setting.initialize()).rejects.toThrow('could not be read')
    expect(setting.ready.value || setting.enabled.value).toBe(false)
    await setting.initialize()
    expect(setting.ready.value).toBe(true)
    expect(setting.enabled.value).toBe(false)
  })

  it.each(['False', '', 'enabled', 0, 1, null, {}])(
    'does not treat a malformed saved value %j as absence',
    async (saved) => {
      const { services, preferenceService } = createServices(saved)
      const setting = useAutoAnalyzePreference(services)
      await expect(setting.initialize()).rejects.toThrow('could not be read')
      expect(setting.ready.value || setting.enabled.value).toBe(false)
      expect(preferenceService.set).not.toHaveBeenCalled()
    },
  )

  it('rejects nonboolean input to the write API without changing confirmed preferences', async () => {
    const { services, preferenceService } = createServices('false')
    const setting = useAutoAnalyzePreference(services)
    await setting.initialize()
    await expect(setting.setEnabled('false' as unknown as boolean)).rejects.toThrow('Invalid')
    expect(preferenceService.set).not.toHaveBeenCalled()
    expect(setting.enabled.value).toBe(false)
    expect(setting.ready.value).toBe(true)
  })

  it('fails closed on a malformed atomic snapshot without trying to erase it', async () => {
    const removeIfUnchanged = vi.fn()
    const get = vi.fn()
    const readSnapshot = vi.fn().mockResolvedValue({
      result: { ok: false, error: 'invalid preference' },
      removeIfUnchanged,
    })
    const setting = useAutoAnalyzePreference(
      shallowRef({
        preferenceService: { readSnapshot, get },
      } as unknown as AppServices),
    )
    await expect(setting.initialize()).rejects.toThrow('could not be read')
    expect(readSnapshot).toHaveBeenCalledExactlyOnceWith(key, 'true')
    expect(get).not.toHaveBeenCalled()
    expect(removeIfUnchanged).not.toHaveBeenCalled()
    expect(setting.ready.value || setting.enabled.value).toBe(false)
  })

  it('adopts a changed stored value on explicit reinitialization, like a settings import', async () => {
    const source = createServices('true')
    const setting = useAutoAnalyzePreference(source.services)
    await setting.initialize()
    expect(setting.enabled.value).toBe(true)
    source.values.set(key, 'false')
    await setting.initialize()
    expect(setting.enabled.value).toBe(false)
    expect(setting.ready.value).toBe(true)
  })

  it('a delayed initial read cannot overwrite a newer explicit opt-out or delay its persistence', async () => {
    const { services, preferenceService, values } = createServices()
    const delayedRead = deferred<string>()
    preferenceService.get.mockImplementationOnce(() => delayedRead.promise)
    const setting = useAutoAnalyzePreference(services)
    const reading = setting.initialize()
    await setting.setEnabled(false)
    expect(values.get(key)).toBe('false')
    delayedRead.resolve('true')
    await reading
    expect(setting.enabled.value).toBe(false)
    expect(setting.ready.value).toBe(true)
  })

  it('orders rapid writes and never marks a pending enable confirmed by an older write', async () => {
    const { services, preferenceService, values } = createServices()
    const delayedFirst = deferred<void>()
    const delayedSecond = deferred<void>()
    preferenceService.set
      .mockImplementationOnce(async (name, value) => {
        await delayedFirst.promise
        values.set(name, value)
      })
      .mockImplementationOnce(async (name, value) => {
        await delayedSecond.promise
        values.set(name, value)
      })
    const first = useAutoAnalyzePreference(services)
    const second = useAutoAnalyzePreference(shallowRef(services.value))
    await first.initialize()
    const disabling = first.setEnabled(false)
    const enabling = second.setEnabled(true)
    expect(first.enabled.value).toBe(true)
    expect(first.ready.value).toBe(false)
    await Promise.resolve()
    expect(preferenceService.set.mock.calls).toEqual([[key, 'false']])
    const initializingDuringWrite = first.initialize()
    delayedFirst.resolve(undefined)
    await disabling
    expect(first.ready.value).toBe(false)
    delayedSecond.resolve(undefined)
    await Promise.all([enabling, initializingDuringWrite])
    expect(preferenceService.set.mock.calls).toEqual([
      [key, 'false'],
      [key, 'true'],
    ])
    expect(values.get(key)).toBe('true')
    expect(first.ready.value && second.ready.value).toBe(true)
  })

  it('does not let a failed superseded write revert the latest successful selection', async () => {
    const { services, preferenceService, values } = createServices()
    const delayedWrite = deferred<void>()
    preferenceService.set.mockImplementationOnce(() => delayedWrite.promise)
    const setting = useAutoAnalyzePreference(services)
    await setting.initialize()
    const first = expect(setting.setEnabled(true)).rejects.toThrow('could not be saved')
    const second = setting.setEnabled(false)
    delayedWrite.reject(new Error('write failed'))
    await Promise.all([first, second])
    expect(values.get(key)).toBe('false')
    expect(setting.enabled.value).toBe(false)
    expect(setting.ready.value).toBe(true)
  })

  it('keeps auto-analysis blocked after a failed opt-out until the user successfully retries', async () => {
    const { services, preferenceService, values } = createServices('true')
    const first = useAutoAnalyzePreference(services)
    const second = useAutoAnalyzePreference(shallowRef(services.value))
    await first.initialize()
    preferenceService.set.mockRejectedValueOnce(new Error('write failed'))
    await expect(first.setEnabled(false)).rejects.toThrow('could not be saved')
    expect(first.ready.value || second.enabled.value).toBe(false)
    expect(values.get(key)).toBe('true')
    await expect(second.initialize()).rejects.toThrow('not confirmed')
    expect(preferenceService.get).toHaveBeenCalledTimes(1)
    expect(second.ready.value).toBe(false)
    await second.setEnabled(false)
    expect(values.get(key)).toBe('false')
    expect(first.ready.value).toBe(true)
    expect(first.enabled.value).toBe(false)
  })

  it('does not leak a previous service’s late result into a different profile or disconnected app', async () => {
    const previous = createServices('true')
    const current = createServices('false')
    const read = deferred<string>()
    previous.preferenceService.get.mockImplementationOnce(() => read.promise)
    const services = shallowRef<AppServices | null>(previous.services.value)
    const setting = useAutoAnalyzePreference(services)
    const stale = setting.initialize()
    services.value = current.services.value
    expect(setting.ready.value || setting.enabled.value).toBe(false)
    await setting.initialize()
    read.resolve('true')
    await stale
    expect(setting.ready.value).toBe(true)
    expect(setting.enabled.value).toBe(false)
    services.value = null
    expect(setting.ready.value || setting.enabled.value).toBe(false)
  })
})
