import { shallowRef, watch, type App } from 'vue'
import { createI18n } from 'vue-i18n'

import zhCN from '../i18n/locales/zh-CN'
import zhTW from '../i18n/locales/zh-TW'
import ruRU from '../i18n/locales/ru-RU'
import { getPreference, setPreference } from '../composables/storage/usePreferenceManager'
import { UI_SETTINGS_KEYS } from '@prompt-optimizer/core'
import type { AppServices } from '../types/services'
import { hostedWorkspace } from '../stores/session/workspaceHost'

import { DEFAULT_LOCALE, sanitizeSupportedLocale, type SupportedLocale } from '../i18n/locale'
export {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  resolveDefaultLocale,
  sanitizeSupportedLocale,
  type SupportedLocale,
} from '../i18n/locale'

// 服务引用
const servicesRef = shallowRef<AppServices | null>(null)

// 设置服务引用的函数
export function setI18nServices(services: AppServices) {
  servicesRef.value = services
}

// 创建i18n实例
type MessageSchema<T> = T extends string ? string : { [Key in keyof T]: MessageSchema<T[Key]> }
type LocaleSchema = MessageSchema<typeof ruRU>

const i18n = createI18n<{ message: LocaleSchema }, SupportedLocale, false>({
  legacy: false,
  locale: DEFAULT_LOCALE,
  fallbackLocale: {
    'zh-TW': ['zh-CN', 'ru-RU'],
    'zh-CN': ['ru-RU'],
    default: ['ru-RU'],
  },
  messages: {
    'zh-CN': zhCN,
    'zh-TW': zhTW,
    'ru-RU': ruRU,
  },
})

let webSessionLocale = false

/** Web tabs start in Russian; their editors share an in-memory language, not a saved draft setting. */
export function enableWebSessionLocale() {
  webSessionLocale = true
  i18n.global.locale.value = hostedWorkspace()?.locale() ?? DEFAULT_LOCALE
}

export function selectWebSessionLocale(locale: SupportedLocale): boolean {
  if (!webSessionLocale) return false
  const view = hostedWorkspace()
  if (view) {
    view.selectLocale(locale)
    i18n.global.locale.value = view.locale()
  } else {
    i18n.global.locale.value = locale
  }
  return true
}

function syncLocaleToElectronMain(locale: string) {
  if (typeof window === 'undefined') return
  const api = window.electronAPI
  if (!api?.app?.setLocale) return

  // Best-effort sync. Desktop-only; web builds simply no-op.
  void api.app.setLocale(locale).catch((error) => {
    console.warn('[i18n] Failed to sync locale to Electron main process:', error)
  })
}

// Keep Electron main process informed so native menus (context menu, etc.)
// can follow the app's selected language.
watch(
  i18n.global.locale,
  (locale) => {
    const value = String(locale || '')
    if (!value) return
    if (typeof document !== 'undefined') document.documentElement.lang = value
    syncLocaleToElectronMain(value)
  },
  { immediate: true },
)

// 初始化语言设置
async function initializeLanguage() {
  if (webSessionLocale) {
    const view = hostedWorkspace()
    if (view) i18n.global.locale.value = view.locale()
    // Neither legacy language key can override the live tab or be reset by opening it.
    return
  }
  try {
    const browserLocale = DEFAULT_LOCALE

    if (!servicesRef.value) {
      console.warn(
        '[i18n] Services unavailable during locale initialization. Falling back to default locale.',
      )
      i18n.global.locale.value = browserLocale
      return
    }

    const savedLanguage = await getPreference<string | null>(
      servicesRef,
      UI_SETTINGS_KEYS.PREFERRED_LANGUAGE,
      null,
    )
    const resolvedLocale = sanitizeSupportedLocale(savedLanguage, browserLocale)

    i18n.global.locale.value = resolvedLocale

    if (savedLanguage !== resolvedLocale) {
      await setPreference(servicesRef, UI_SETTINGS_KEYS.PREFERRED_LANGUAGE, resolvedLocale)
    }
  } catch (error) {
    console.error('[i18n] Failed to initialize locale:', error)
    i18n.global.locale.value = DEFAULT_LOCALE
  }
}

// 导出插件安装函数
export function installI18n(app: App) {
  initializeLanguage() // 异步初始化，不阻塞应用启动
  app.use(i18n)
}

// 导出延迟初始化函数 - 用于Extension等需要等待服务初始化的场景
export async function initializeI18nWithStorage() {
  await initializeLanguage()
}

// 导出基础安装函数 - 只安装插件，不初始化语言
export function installI18nOnly(app: App) {
  app.use(i18n)
}

// 导出i18n实例
export { i18n }
