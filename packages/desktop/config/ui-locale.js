const DEFAULT_UI_LOCALE = 'ru-RU'
const SUPPORTED_UI_LOCALES = new Set([DEFAULT_UI_LOCALE, 'zh-CN', 'zh-TW'])

function normalizeUiLocale(locale) {
  if (typeof locale !== 'string' || !locale.trim()) return null
  const normalized = locale.trim()
  if (SUPPORTED_UI_LOCALES.has(normalized)) return normalized

  const lower = normalized.toLowerCase()
  if (lower === 'zh' || lower.startsWith('zh-')) {
    if (/^zh-(tw|hk|mo)(-|$)/.test(lower) || lower.includes('hant')) return 'zh-TW'
    return 'zh-CN'
  }
  if (/^(ru|en)(-|$)/.test(lower)) return DEFAULT_UI_LOCALE
  return null
}

function localizedNativeText(locale, russian, simplifiedChinese, traditionalChinese) {
  switch (normalizeUiLocale(locale)) {
    case 'zh-CN':
      return simplifiedChinese
    case 'zh-TW':
      return traditionalChinese
    default:
      return russian
  }
}

module.exports = { DEFAULT_UI_LOCALE, normalizeUiLocale, localizedNativeText }
