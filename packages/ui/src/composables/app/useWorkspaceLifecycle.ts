import type { Ref } from 'vue'
import { GLOBAL_SETTINGS_STORAGE_KEY, type GlobalSettingsSnapshot } from '@prompt-optimizer/core'
import type { AppServices } from '../../types/services'
import type { useSessionManager } from '../../stores/session/useSessionManager'
import { useGlobalSettings } from '../../stores/settings/useGlobalSettings'
import { flushEditorCheckpoints } from '../../stores/session/editorCheckpoints'
import { hostedWorkspace } from '../../stores/session/workspaceHost'
import { useAutoAnalyzePreference } from '../prompt/useAutoAnalyzePreference'

interface WorkspaceLifecycleOptions {
  services: Ref<AppServices | null>
  sessionManager: Pick<
    ReturnType<typeof useSessionManager>,
    'saveAllSessions' | 'hasUnsavedSessions' | 'beginSessionRestore'
  >
  isWorkspaceBusy: () => boolean
  cancelAutosave: () => void
  setLocale: (locale: string) => void
  refreshHistory: () => Promise<unknown>
  refreshTextModels: () => Promise<unknown>
  dispatchTextModelRefreshEvents: () => void
}

/** Keeps host coordination and shared settings refresh separate from the editor's prompt state. */
export function useWorkspaceLifecycle(options: WorkspaceLifecycleOptions) {
  const { services, sessionManager, isWorkspaceBusy } = options
  const sharedSettings = useGlobalSettings()
  const autoAnalysis = useAutoAnalyzePreference(services)

  async function sessionCheckpoint(): Promise<boolean> {
    if (isWorkspaceBusy()) return false
    await flushEditorCheckpoints()
    return (await sessionManager.saveAllSessions()) && !sessionManager.hasUnsavedSessions
  }

  async function prepareSessionRestore(): Promise<(() => void) | null> {
    if (isWorkspaceBusy() || !(await (hostedWorkspace()?.otherEditorsReady() ?? true))) return null
    const resume = await sessionManager.beginSessionRestore()
    if (isWorkspaceBusy()) {
      resume()
      return null
    }
    options.cancelAutosave()
    return resume
  }

  async function refreshShared() {
    const preference = services.value?.preferenceService
    if (!preference) return
    const saved = await preference.get<string>(GLOBAL_SETTINGS_STORAGE_KEY, '')
    if (saved) {
      const appearance = JSON.parse(saved) as Partial<GlobalSettingsSnapshot>
      if (appearance.selectedThemeId) sharedSettings.updateThemeId(appearance.selectedThemeId)
      if (appearance.preferredLanguage) {
        sharedSettings.updatePreferredLanguage(appearance.preferredLanguage)
        options.setLocale(sharedSettings.state.preferredLanguage)
      }
      if (appearance.builtinTemplateLanguage) {
        sharedSettings.updateBuiltinTemplateLanguage(appearance.builtinTemplateLanguage)
      }
    }
    await Promise.all([options.refreshHistory(), options.refreshTextModels(), autoAnalysis.initialize()])
    options.dispatchTextModelRefreshEvents()
    window.dispatchEvent(new Event('image-workspace-refresh-image-models'))
  }

  return { sessionCheckpoint, prepareSessionRestore, refreshShared }
}
