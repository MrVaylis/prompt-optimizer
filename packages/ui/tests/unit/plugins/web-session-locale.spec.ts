import { describe, expect, it, vi } from 'vitest'
import type { AppServices } from '../../../src/types/services'
import {
  enableWebSessionLocale,
  i18n,
  initializeI18nWithStorage,
  selectWebSessionLocale,
  setI18nServices,
} from '../../../src/plugins/i18n'

describe('transient Web interface locale', () => {
  it('ignores stored Chinese and browser preferences on open, preserving them for other runtimes', async () => {
    const get = vi.fn(async () => 'zh-CN')
    const set = vi.fn(async () => {})
    setI18nServices({ preferenceService: { get, set } } as unknown as AppServices)
    i18n.global.locale.value = 'zh-TW'
    enableWebSessionLocale()
    await initializeI18nWithStorage()
    expect(i18n.global.locale.value).toBe('ru-RU')
    expect(selectWebSessionLocale('zh-CN')).toBe(true)
    await initializeI18nWithStorage()
    expect(i18n.global.locale.value).toBe('zh-CN')
    enableWebSessionLocale()
    expect(i18n.global.locale.value).toBe('ru-RU')
    expect(get).not.toHaveBeenCalled()
    expect(set).not.toHaveBeenCalled()
  })
})
