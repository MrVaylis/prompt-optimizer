import { describe, expect, it } from 'vitest'
import { ruRU, dateRuRU, zhCN, dateZhCN, zhTW, dateZhTW } from 'naive-ui'
import { resolveNaiveLocales } from '../../../src/i18n/naive-locales'

describe('Naive UI localized widget defaults', () => {
  it('uses Russian widgets and date formatting by default and for legacy English', () => {
    for (const locale of ['ru-RU', 'en-US', 'unknown']) {
      expect(resolveNaiveLocales(locale)).toEqual({ locale: ruRU, dateLocale: dateRuRU })
    }
  })
  it('preserves each explicitly selected Chinese locale', () => {
    expect(resolveNaiveLocales('zh-CN')).toEqual({ locale: zhCN, dateLocale: dateZhCN })
    expect(resolveNaiveLocales('zh-TW')).toEqual({ locale: zhTW, dateLocale: dateZhTW })
  })
})
