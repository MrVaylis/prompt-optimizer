import { ref, shallowRef } from 'vue'
import type { IPreferenceService } from '@prompt-optimizer/core'
import { SESSION_STORAGE_KEYS } from './sessionKeys'
import { hostedWorkspace, usesServerWorkspaces } from './workspaceHost'

export type WorkspaceRow = {
  id: string
  number: number
  name: string | null
  ttl: number
  updated: number
  revision: number
}
type SnapshotCell = { revision: number; value: unknown }
type WorkspaceSheet = { info: WorkspaceRow; snapshots: Record<string, SnapshotCell> }
type WorkspaceCatalog = { sessions: WorkspaceRow[]; ttl: number }
const modeKeys = Object.values(SESSION_STORAGE_KEYS)
const sessionReceipts: Record<string, string> = {
  'basic-user:parallel-professional:v1:models': 'parallel-models',
  'basic-user:parallel-professional:v1:last': 'parallel-last',
  'workspace:editor-checkpoints': 'editor-history',
}
const modeFor = (key: string) =>
  modeKeys.includes(key)
    ? key.slice('session/v1/'.length)
    : Object.prototype.hasOwnProperty.call(sessionReceipts, key)
      ? sessionReceipts[key]!
      : null
const WORKSPACE_POINTER_KEY = 'po:server-workspace'
const TAB_LEASE_KEY = 'po:workspace-leader'
export const serverWorkspaces = {
  enabled: ref(false),
  rows: shallowRef<WorkspaceRow[]>([]),
  active: ref(''),
  defaultTtl: ref(0),
  recovered: ref(false),
}
const serverBackedPreferences = new WeakSet<IPreferenceService>()
export const scopedServerPreferences = (s: IPreferenceService) => serverBackedPreferences.has(s)
let activeSnapshots: Record<string, SnapshotCell> = {}
let snapshotWriteChain: Promise<unknown> = Promise.resolve()
function enqueueSnapshotWrite<T>(fn: () => Promise<T>): Promise<T> {
  const task = snapshotWriteChain.catch(() => {}).then(fn)
  snapshotWriteChain = task
  return task
}
const cloneSnapshot = <T>(v: T): T => (v == null ? v : JSON.parse(JSON.stringify(v)))
const snapshotsEqual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
class RequestFault extends Error {
  status: number
  constructor(s: number) {
    super('Workspace unavailable')
    this.status = s
  }
}
async function requestWorkspaceApi<T>(method: string, path = '', body?: unknown): Promise<T> {
  const r = await fetch('/api/workspaces' + path, {
    method,
    headers: {
      'X-Workspace-Client': '1',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    credentials: 'same-origin',
    cache: 'no-store',
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!r.ok) throw new RequestFault(r.status)
  return (await r.json()) as T
}
let updates: BroadcastChannel | undefined
function broadcastCatalogUpdate() {
  updates?.postMessage('catalog')
}
function listenForCatalogUpdates() {
  if (!updates && typeof BroadcastChannel !== 'undefined') {
    updates = new BroadcastChannel('po:workspace-list')
    updates.onmessage = () => {
      void refreshWorkspaceList().catch(() => {})
    }
  }
}
function applyCatalog(value: WorkspaceCatalog) {
  serverWorkspaces.rows.value = value.sessions
  serverWorkspaces.defaultTtl.value = value.ttl
}
export async function refreshWorkspaceList() {
  applyCatalog(await requestWorkspaceApi<WorkspaceCatalog>('GET'))
}
export async function createWorkspace() {
  const row = await requestWorkspaceApi<WorkspaceRow>('POST', '', { id: crypto.randomUUID() })
  broadcastCatalogUpdate()
  return row
}
export async function updateWorkspace(id: string, patch: { name?: string; ttl?: number }) {
  await refreshWorkspaceList()
  const current = serverWorkspaces.rows.value.find((x) => x.id === id)
  if (!current) throw new RequestFault(404)
  await requestWorkspaceApi('PUT', '/' + id, { revision: current.revision, ...patch })
  await refreshWorkspaceList()
  broadcastCatalogUpdate()
}
export async function setWorkspaceDefault(ttl: number) {
  await requestWorkspaceApi('PUT', '/policy', { ttl })
  await refreshWorkspaceList()
  broadcastCatalogUpdate()
}
export async function closeWorkspace(row: WorkspaceRow) {
  await requestWorkspaceApi('DELETE', '/' + row.id, { revision: row.revision })
  await refreshWorkspaceList()
  broadcastCatalogUpdate()
}
export async function touchWorkspace() {
  if (serverWorkspaces.active.value)
    await requestWorkspaceApi('POST', '/' + serverWorkspaces.active.value + '/touch')
}
let navigatingAway = false
export function discardWorkspaceWrites() {
  navigatingAway = true
}
export function switchWorkspace(id: string) {
  const view = hostedWorkspace()
  if (!view) throw new Error('Workspace host unavailable')
  return view.select(id)
}
export function selectWorkspacePointer(id: string) {
  sessionStorage.setItem(WORKSPACE_POINTER_KEY, id)
}
async function initServerSession() {
  const boundId = hostedWorkspace()?.id()
  if (boundId) {
    // Additional editors do not create a tab/lease or change the tab's selected pointer.
    const sheet = await requestWorkspaceApi<WorkspaceSheet>('GET', '/' + boundId)
    activeSnapshots = sheet.snapshots
    serverWorkspaces.active.value = boundId
    await refreshWorkspaceList()
    return
  }
  const prior = sessionStorage.getItem(WORKSPACE_POINTER_KEY)
  const navigation = (
    performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  )?.type
  const continuing = !!prior && (navigation === 'reload' || navigation === 'back_forward')
  const acquire = async () => {
    applyCatalog(await requestWorkspaceApi<WorkspaceCatalog>('POST', '/open'))
    // A duplicated tab may inherit sessionStorage and even a reload entry in Chromium.
    // The tab lease concerns its own navigation identity, not a named session.
    let ownLease = true
    const saved = sessionStorage.getItem(TAB_LEASE_KEY)
    const tabId = continuing && saved ? saved : crypto.randomUUID()
    if (navigator.locks) {
      ownLease = await new Promise<boolean>((resolve, reject) => {
        void navigator.locks
          .request(TAB_LEASE_KEY + ':' + tabId, { ifAvailable: true }, async (lock) => {
            resolve(!!lock)
            if (lock)
              await new Promise<void>((done) =>
                window.addEventListener('pagehide', () => done(), { once: true }),
              )
          })
          .catch(reject)
      })
    }
    sessionStorage.setItem(TAB_LEASE_KEY, ownLease ? tabId : crypto.randomUUID())
    const resume = continuing && ownLease && serverWorkspaces.rows.value.some((r) => r.id === prior)
    const id = resume ? prior! : (await createWorkspace()).id
    const sheet = await requestWorkspaceApi<WorkspaceSheet>('GET', '/' + id)
    activeSnapshots = sheet.snapshots
    serverWorkspaces.active.value = id
    sessionStorage.setItem(WORKSPACE_POINTER_KEY, id)
    await refreshWorkspaceList()
  }
  if (navigator.locks) await navigator.locks.request('po:open-workspace', acquire)
  else await acquire()
}
async function persistSnapshot(mode: string, value: unknown) {
  if (navigatingAway) return
  const id = serverWorkspaces.active.value
  const prev = activeSnapshots[mode]?.revision ?? 0
  try {
    const reply = await requestWorkspaceApi<{ revision: number }>('PUT', '/' + id + '/snapshot/' + mode, {
      revision: prev,
      value,
    })
    activeSnapshots[mode] = { revision: reply.revision, value: cloneSnapshot(value) }
    return
  } catch (e) {
    if (!(e instanceof RequestFault) || ![404, 409].includes(e.status)) throw e
  }
  // Another tab edited/deleted this exact text after our read. Keep both versions.
  const snapshot = Object.fromEntries(Object.entries(activeSnapshots).map(([m, c]) => [m, c.value]))
  snapshot[mode] = value
  const recovered = await requestWorkspaceApi<WorkspaceSheet>('POST', '/recover', {
    id: crypto.randomUUID(),
    snapshots: snapshot,
  })
  activeSnapshots = recovered.snapshots
  serverWorkspaces.active.value = recovered.info.id
  const view = hostedWorkspace()
  if (view) view.recovered(recovered.info.id)
  else selectWorkspacePointer(recovered.info.id)
  serverWorkspaces.recovered.value = true
  broadcastCatalogUpdate()
  await refreshWorkspaceList()
}
export async function connectServerWorkspaces(service: IPreferenceService): Promise<IPreferenceService> {
  if (!usesServerWorkspaces()) return service
  listenForCatalogUpdates()
  try {
    await initServerSession()
  } catch (error) {
    hostedWorkspace()?.failed()
    throw error
  }
  serverWorkspaces.enabled.value = true
  // Only workspace modes and their explicit editing/run receipts reach the server. Credentials, history,
  // user assets and the complete legacy export stay in the original browser store.
  const scoped: IPreferenceService = new Proxy(service, {
    get(target, prop) {
      if (prop === 'get')
        return async <T>(key: string, def: T) => {
          const m = modeFor(key)
          return m ? cloneSnapshot(activeSnapshots[m]?.value ?? def) : target.get(key, def)
        }
      if (prop === 'set' || prop === 'delete')
        return async (key: string, value: unknown) => {
          const m = modeFor(key)
          if (!m) return prop === 'delete' ? target.delete(key) : target.set(key, value)
          await enqueueSnapshotWrite(() =>
            persistSnapshot(m, prop === 'delete' ? null : cloneSnapshot(value)),
          )
        }
      if (prop === 'compareAndSet')
        return async (key: string, expected: unknown, value: unknown) => {
          const m = modeFor(key)
          if (!m) return target.compareAndSet?.(key, expected, value) ?? false
          return enqueueSnapshotWrite(async () => {
            if (!snapshotsEqual(activeSnapshots[m]?.value ?? null, expected ?? null)) return false
            await persistSnapshot(m, cloneSnapshot(value))
            return true
          })
        }
      if (prop === 'readSnapshot')
        return async <T>(key: string, def: T) => {
          const m = modeFor(key)
          if (!m) return target.readSnapshot!(key, def)
          const original = cloneSnapshot(activeSnapshots[m]?.value ?? null)
          return {
            result: { ok: true, value: cloneSnapshot(original ?? def) },
            removeIfUnchanged: () => scoped.compareAndSet!(key, original, null),
          }
        }
      const v = Reflect.get(target, prop, target)
      return typeof v === 'function' ? v.bind(target) : v
    },
  })
  serverBackedPreferences.add(scoped)
  legacy = service
  return scoped
}

let legacy: IPreferenceService | undefined
export async function restoreLegacyWorkspace() {
  if (!legacy) throw new Error('Legacy workspace unavailable')
  const snapshot: Record<string, unknown> = {}
  for (const key of modeKeys) {
    const value = await legacy.get(key, null)
    if (value !== null) snapshot[modeFor(key)!] = value
  }
  if (!Object.keys(snapshot).length) return null
  const sheet = await requestWorkspaceApi<WorkspaceSheet>('POST', '/recover', {
    id: crypto.randomUUID(),
    snapshots: snapshot,
  })
  await refreshWorkspaceList()
  broadcastCatalogUpdate()
  return sheet.info.id
}
