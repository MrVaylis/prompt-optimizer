import { ruRU, dateRuRU, zhCN, dateZhCN, zhTW, dateZhTW } from 'naive-ui'

/** Keep component and date-picker locale selection consistent with the app locale. */
export function resolveNaiveLocales(locale: string) {
  switch (locale) {
    case 'zh-CN':
      return { locale: zhCN, dateLocale: dateZhCN }
    case 'zh-TW':
      return { locale: zhTW, dateLocale: dateZhTW }
    default:
      return { locale: ruRU, dateLocale: dateRuRU }
  }
}
