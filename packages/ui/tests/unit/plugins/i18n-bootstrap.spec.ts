import { afterEach, describe, expect, it, vi } from 'vitest'

import { UI_SETTINGS_KEYS } from '@prompt-optimizer/core'
import zhCN from '../../../src/i18n/locales/zh-CN'
import zhTW from '../../../src/i18n/locales/zh-TW'
import ruRU from '../../../src/i18n/locales/ru-RU'
import {
  i18n,
  initializeI18nWithStorage,
  resolveDefaultLocale,
  sanitizeSupportedLocale,
  setI18nServices,
} from '../../../src/plugins/i18n'

const setNavigatorLocales = (language: string, languages: string[] = [language]) => {
  Object.defineProperty(window.navigator, 'language', {
    configurable: true,
    value: language,
  })

  Object.defineProperty(window.navigator, 'languages', {
    configurable: true,
    value: languages,
  })
}

afterEach(() => {
  i18n.global.locale.value = 'ru-RU'
  vi.restoreAllMocks()
})

describe('i18n bootstrap helpers', () => {
  it('defaults to Russian regardless of system or browser language', () => {
    for (const locale of [undefined, '', 'en-US', 'zh-CN', 'zh-TW', 'ja-JP', 'ru-RU']) {
      expect(resolveDefaultLocale(locale)).toBe('ru-RU')
    }
    expect(resolveDefaultLocale(['zh-CN', 'en-US'])).toBe('ru-RU')
  })

  it('preserves explicit supported Chinese and Russian preferences', () => {
    expect(sanitizeSupportedLocale('zh-CN')).toBe('zh-CN')
    expect(sanitizeSupportedLocale('zh-TW')).toBe('zh-TW')
    expect(sanitizeSupportedLocale('ru-RU')).toBe('ru-RU')
  })

  it('normalizes legacy English, abbreviated Russian and Chinese preferences', () => {
    expect(sanitizeSupportedLocale('zh')).toBe('zh-CN')
    expect(sanitizeSupportedLocale('zh-HK')).toBe('zh-TW')
    expect(sanitizeSupportedLocale('zh-Hant')).toBe('zh-TW')
    expect(sanitizeSupportedLocale('en')).toBe('ru-RU')
    expect(sanitizeSupportedLocale('en-US')).toBe('ru-RU')
    expect(sanitizeSupportedLocale('ru')).toBe('ru-RU')
  })

  it('falls back to Russian for unsupported or missing saved locales', () => {
    expect(sanitizeSupportedLocale('ja-JP')).toBe('ru-RU')
    expect(sanitizeSupportedLocale('')).toBe('ru-RU')
    expect(sanitizeSupportedLocale(undefined)).toBe('ru-RU')
  })

  it.each([null, 'en-US'])('initializes the former or missing UI preference %s to Russian', async (saved) => {
    setNavigatorLocales('zh-CN')
    const get = vi.fn().mockResolvedValue(saved)
    const set = vi.fn().mockResolvedValue(undefined)
    setI18nServices({ preferenceService: { get, set } } as any)
    await initializeI18nWithStorage()
    expect(i18n.global.locale.value).toBe('ru-RU')
    expect(get).toHaveBeenCalledWith(UI_SETTINGS_KEYS.PREFERRED_LANGUAGE, null)
    expect(set).toHaveBeenCalledWith(UI_SETTINGS_KEYS.PREFERRED_LANGUAGE, 'ru-RU')
  })

  it('normalizes legacy zh preference during initialization instead of overwriting it with Russian', async () => {
    setNavigatorLocales('en-US')

    const get = vi.fn().mockResolvedValue('zh')
    const set = vi.fn().mockResolvedValue(undefined)

    setI18nServices({
      preferenceService: {
        get,
        set,
      },
    } as any)

    await initializeI18nWithStorage()

    expect(i18n.global.locale.value).toBe('zh-CN')
    expect(set).toHaveBeenCalledWith(UI_SETTINGS_KEYS.PREFERRED_LANGUAGE, 'zh-CN')
  })

  it('uses endonyms for language switcher labels in every locale bundle', () => {
    const expected = {
      'zh-CN': '简体中文',
      'zh-TW': '繁體中文',
      'ru-RU': 'Русский',
    }

    expect(zhCN.settings.languageSwitcher.languages).toEqual(expected)
    expect(zhTW.settings.languageSwitcher.languages).toEqual(expected)
    expect(ruRU.settings.languageSwitcher.languages).toEqual(expected)
  })
})
