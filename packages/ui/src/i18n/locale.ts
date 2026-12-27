export type SupportedLocale = 'ru-RU' | 'zh-CN' | 'zh-TW'

export const DEFAULT_LOCALE: SupportedLocale = 'ru-RU'
export const SUPPORTED_LOCALES: readonly SupportedLocale[] = ['zh-CN', 'zh-TW', 'ru-RU']

/** The product defaults to Russian independently of OS/browser settings. */
export function resolveDefaultLocale(_browserLanguage?: string | readonly string[]): SupportedLocale {
  return DEFAULT_LOCALE
}

export function sanitizeSupportedLocale(
  locale: string | null | undefined,
  fallback: SupportedLocale = DEFAULT_LOCALE,
): SupportedLocale {
  const lower = String(locale ?? '')
    .trim()
    .toLowerCase()
  if (lower === 'ru' || lower.startsWith('ru-') || lower === 'en' || lower.startsWith('en-')) {
    // Migrate the former English UI selection to its Russian replacement.
    return 'ru-RU'
  }
  if (lower === 'zh' || lower.startsWith('zh-')) {
    if (
      lower.includes('hant') ||
      lower.startsWith('zh-tw') ||
      lower.startsWith('zh-hk') ||
      lower.startsWith('zh-mo')
    ) {
      return 'zh-TW'
    }
    return 'zh-CN'
  }
  return fallback
}
