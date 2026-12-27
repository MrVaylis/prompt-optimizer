import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { shallowRef } from 'vue'
import { GLOBAL_SETTINGS_STORAGE_KEY, UI_SETTINGS_KEYS } from '@prompt-optimizer/core'
import type { AppServices } from '../../../src/types/services'
import { useGlobalSettings } from '../../../src/stores/settings/useGlobalSettings'
import { useWorkspaceLifecycle } from '../../../src/composables/app/useWorkspaceLifecycle'

const { otherEditorsReady, flushEditorCheckpoints } = vi.hoisted(() => ({
  otherEditorsReady: vi.fn(async () => true),
  flushEditorCheckpoints: vi.fn(async () => {}),
}))
vi.mock('../../../src/stores/session/workspaceHost', () => ({
  hostedWorkspace: () => ({ otherEditorsReady }),
}))
vi.mock('../../../src/stores/session/editorCheckpoints', () => ({ flushEditorCheckpoints }))

function fixture() {
  const state = { busy: false, unsaved: false }
  const release = vi.fn()
  const preference = {
    get: vi.fn(async (_key: string, fallback: unknown) => fallback),
  }
  const options = {
    services: shallowRef({ preferenceService: preference } as unknown as AppServices),
    sessionManager: {
      saveAllSessions: vi.fn(async () => true),
      get hasUnsavedSessions() {
        return state.unsaved
      },
      beginSessionRestore: vi.fn(async () => release),
    },
    isWorkspaceBusy: () => state.busy,
    cancelAutosave: vi.fn(),
    setLocale: vi.fn(),
    refreshHistory: vi.fn(async () => {}),
    refreshTextModels: vi.fn(async () => {}),
    dispatchTextModelRefreshEvents: vi.fn(),
  }
  return { ...useWorkspaceLifecycle(options), options, preference, state, release }
}

describe('hosted workspace lifecycle', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    otherEditorsReady.mockResolvedValue(true)
  })

  it('only confirms a checkpoint when both editor and session writes are settled', async () => {
    const app = fixture()
    app.state.busy = true
    expect(await app.sessionCheckpoint()).toBe(false)
    expect(flushEditorCheckpoints).not.toHaveBeenCalled()
    expect(app.options.sessionManager.saveAllSessions).not.toHaveBeenCalled()
    app.state.busy = false
    app.state.unsaved = true
    expect(await app.sessionCheckpoint()).toBe(false)
    app.state.unsaved = false
    expect(await app.sessionCheckpoint()).toBe(true)
    expect(flushEditorCheckpoints).toHaveBeenCalledTimes(2)
  })

  it('refuses import while another editor is busy and rechecks activity after acquiring the lock', async () => {
    const app = fixture()
    otherEditorsReady.mockResolvedValueOnce(false)
    expect(await app.prepareSessionRestore()).toBeNull()
    expect(app.options.sessionManager.beginSessionRestore).not.toHaveBeenCalled()
    app.options.sessionManager.beginSessionRestore.mockImplementationOnce(async () => {
      app.state.busy = true
      return app.release
    })
    expect(await app.prepareSessionRestore()).toBeNull()
    expect(app.release).toHaveBeenCalledOnce()
    expect(app.options.cancelAutosave).not.toHaveBeenCalled()
    app.state.busy = false
    expect(await app.prepareSessionRestore()).toBe(app.release)
    expect(app.options.cancelAutosave).toHaveBeenCalledOnce()
  })

  it('refreshes shared appearance, history and models without overwriting the editor route', async () => {
    const app = fixture()
    const settings = useGlobalSettings()
    settings.updateFunctionMode('image')
    app.preference.get.mockImplementation(async (key, fallback) => {
      if (key === GLOBAL_SETTINGS_STORAGE_KEY) {
        return JSON.stringify({
          selectedThemeId: 'dark',
          preferredLanguage: 'ru-RU',
          builtinTemplateLanguage: 'ru-RU',
          functionMode: 'basic',
        })
      }
      if (key === UI_SETTINGS_KEYS.AUTO_ANALYZE_OPTIMIZED_PROMPT) return 'false'
      return fallback
    })
    const imageRefresh = vi.fn()
    window.addEventListener('image-workspace-refresh-image-models', imageRefresh, { once: true })
    await app.refreshShared()
    expect(settings.state).toMatchObject({
      selectedThemeId: 'dark',
      preferredLanguage: 'ru-RU',
      builtinTemplateLanguage: 'ru-RU',
      functionMode: 'image',
    })
    expect(app.options.setLocale).toHaveBeenCalledWith('ru-RU')
    expect(app.options.refreshHistory).toHaveBeenCalledOnce()
    expect(app.options.refreshTextModels).toHaveBeenCalledOnce()
    expect(app.options.dispatchTextModelRefreshEvents).toHaveBeenCalledOnce()
    expect(imageRefresh).toHaveBeenCalledOnce()
  })
})
