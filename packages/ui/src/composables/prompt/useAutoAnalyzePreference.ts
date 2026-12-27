import { computed, ref, toRaw, type Ref } from 'vue'
import { UI_SETTINGS_KEYS } from '@prompt-optimizer/core'
import type { AppServices } from '../../types/services'

type PreferenceService = AppServices['preferenceService']
type Pending = { generation: number; promise: Promise<void> }
type SharedState = {
  enabled: Ref<boolean>
  ready: Ref<boolean>
  generation: number
  read?: Pending
  write?: Pending
  writeTail: Promise<void>
  writeFailed: boolean
}

const settingsKey = UI_SETTINGS_KEYS.AUTO_ANALYZE_OPTIMIZED_PROMPT
// A single preference service is shared by the app and its workspaces. Distinct
// stores/profiles must not inherit another service's pending or saved preference.
const stateByService = new WeakMap<PreferenceService, SharedState>()

function stateFor(service: PreferenceService): SharedState {
  let state = stateByService.get(service)
  if (!state) {
    state = {
      enabled: ref(false),
      ready: ref(false),
      generation: 0,
      writeTail: Promise.resolve(),
      writeFailed: false,
    }
    stateByService.set(service, state)
  }
  return state
}

async function readEnabled(service: PreferenceService): Promise<boolean> {
  // A missing value enables the feature by default. A read/decoding error or
  // a malformed existing value is not the same as a missing preference.
  let value: unknown
  if (service.readSnapshot) {
    const snapshot = await service.readSnapshot<unknown>(settingsKey, 'true')
    if (!snapshot.result.ok) throw new Error('Auto-analysis preference could not be decoded')
    value = snapshot.result.value
  } else {
    value = await service.get<unknown>(settingsKey, 'true')
  }
  if (value === 'true' || value === true) return true
  if (value === 'false' || value === false) return false
  throw new Error('Invalid auto-analysis preference')
}

/**
 * Auto-analysis must only run when both ready and enabled are true.
 * Every explicit initialization reads the persisted value (including after a
 * backup import), coalescing concurrent reads and awaiting the latest write.
 */
export function useAutoAnalyzePreference(services: Ref<AppServices | null>) {
  const preference = computed(() => {
    const service = services.value?.preferenceService
    return service ? toRaw(service) : null
  })
  const shared = computed(() => (preference.value ? stateFor(preference.value) : null))
  const enabled = computed(() => shared.value?.enabled.value ?? false)
  const ready = computed(() => shared.value?.ready.value ?? false)

  function requirePreference() {
    const service = preference.value
    if (!service) throw new Error('Auto-analysis preference service is unavailable')
    return { service, state: stateFor(service) }
  }

  async function initialize(): Promise<void> {
    const { service, state } = requirePreference()
    if (state.write) return state.write.promise
    // Do not turn an unsuccessful opt-out write back on by reading the old
    // value automatically. An explicit successful retry can recover the state.
    if (state.writeFailed) throw new Error('Auto-analysis preference write was not confirmed')
    if (state.read?.generation === state.generation) return state.read.promise

    const generation = ++state.generation
    state.ready.value = false
    const promise = (async () => {
      try {
        const value = await readEnabled(service)
        if (generation === state.generation) {
          state.enabled.value = value
          state.ready.value = true
        }
      } catch {
        if (generation === state.generation) {
          state.enabled.value = false
          state.ready.value = false
        }
        throw new Error('Auto-analysis preference could not be read')
      }
    })()
    state.read = { generation, promise }
    const finish = () => {
      if (state.read?.generation === generation) state.read = undefined
    }
    void promise.then(finish, finish)
    return promise
  }

  async function setEnabled(value: boolean): Promise<void> {
    if (typeof value !== 'boolean') throw new Error('Invalid auto-analysis preference')
    const { service, state } = requirePreference()
    const generation = ++state.generation
    state.enabled.value = value
    state.ready.value = false
    state.writeFailed = false

    // Keep storage writes in request order; a failing older write must not
    // roll back a later selection. The generation also invalidates stale
    // asynchronous reads without blocking a user's opt-out on a delayed read.
    const promise = state.writeTail.then(async () => {
      try {
        await service.set(settingsKey, value ? 'true' : 'false')
        if (generation === state.generation) state.ready.value = true
      } catch {
        if (generation === state.generation) {
          state.enabled.value = false
          state.ready.value = false
          state.writeFailed = true
        }
        throw new Error('Auto-analysis preference could not be saved')
      }
    })
    state.writeTail = promise.then(
      () => undefined,
      () => undefined,
    )
    state.write = { generation, promise }
    const finish = () => {
      if (state.write?.generation === generation) state.write = undefined
    }
    void promise.then(finish, finish)
    return promise
  }

  return { enabled, ready, initialize, setEnabled }
}
