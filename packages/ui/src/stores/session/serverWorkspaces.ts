import { ref, shallowRef } from 'vue'
import type { IPreferenceService } from '@prompt-optimizer/core'
import { SESSION_STORAGE_KEYS } from './sessionKeys'

export type WorkspaceRow = {
  id: string
  number: number
  name: string | null
  ttl: number
  updated: number
  revision: number
}
type Cell = { revision: number; value: unknown }
type Sheet = { info: WorkspaceRow; snapshots: Record<string, Cell> }
type Catalog = { sessions: WorkspaceRow[]; ttl: number }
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
const pointer = 'po:server-workspace'
const seen = 'po:workspace-leader'
export const serverWorkspaces = {
  enabled: ref(false),
  rows: shallowRef<WorkspaceRow[]>([]),
  active: ref(''),
  defaultTtl: ref(0),
  recovered: ref(false),
}
const named = new WeakSet<IPreferenceService>()
export const scopedServerPreferences = (s: IPreferenceService) => named.has(s)
let cells: Record<string, Cell> = {}
let chain: Promise<unknown> = Promise.resolve()
function queue<T>(fn: () => Promise<T>): Promise<T> {
  const task = chain.catch(() => {}).then(fn)
  chain = task
  return task
}
const copy = <T>(v: T): T => (v == null ? v : JSON.parse(JSON.stringify(v)))
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
class RequestFault extends Error {
  status: number
  constructor(s: number) {
    super('Workspace unavailable')
    this.status = s
  }
}
async function api<T>(method: string, path = '', body?: unknown): Promise<T> {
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
function broadcast() {
  updates?.postMessage('catalog')
}
function listen() {
  if (!updates && typeof BroadcastChannel !== 'undefined') {
    updates = new BroadcastChannel('po:workspace-list')
    updates.onmessage = () => {
      void refreshWorkspaceList().catch(() => {})
    }
  }
}
function catalog(value: Catalog) {
  serverWorkspaces.rows.value = value.sessions
  serverWorkspaces.defaultTtl.value = value.ttl
}
export async function refreshWorkspaceList() {
  catalog(await api<Catalog>('GET'))
}
export async function createWorkspace() {
  const row = await api<WorkspaceRow>('POST', '', { id: crypto.randomUUID() })
  broadcast()
  return row
}
export async function updateWorkspace(id: string, patch: { name?: string; ttl?: number }) {
  await refreshWorkspaceList()
  const current = serverWorkspaces.rows.value.find((x) => x.id === id)
  if (!current) throw new RequestFault(404)
  await api('PUT', '/' + id, { revision: current.revision, ...patch })
  await refreshWorkspaceList()
  broadcast()
}
export async function setWorkspaceDefault(ttl: number) {
  await api('PUT', '/policy', { ttl })
  await refreshWorkspaceList()
  broadcast()
}
export async function closeWorkspace(row: WorkspaceRow) {
  await api('DELETE', '/' + row.id, { revision: row.revision })
  await refreshWorkspaceList()
  broadcast()
}
export async function touchWorkspace() {
  if (serverWorkspaces.active.value) await api('POST', '/' + serverWorkspaces.active.value + '/touch')
}
let departing = false
export function switchWorkspace(id: string) {
  departing = true
  sessionStorage.setItem(pointer, id)
  window.location.reload()
}
async function initServerSession() {
  const prior = sessionStorage.getItem(pointer)
  const navigation = (
    performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  )?.type
  const continuing = !!prior && (navigation === 'reload' || navigation === 'back_forward')
  const acquire = async () => {
    catalog(await api<Catalog>('POST', '/open'))
    // A duplicated tab may inherit sessionStorage and even a reload entry in Chromium.
    // The tab lease concerns its own navigation identity, not a named session.
    let ownLease = true
    const saved = sessionStorage.getItem(seen)
    const tabId = continuing && saved ? saved : crypto.randomUUID()
    if (navigator.locks) {
      ownLease = await new Promise<boolean>((resolve, reject) => {
        void navigator.locks
          .request(seen + ':' + tabId, { ifAvailable: true }, async (lock) => {
            resolve(!!lock)
            if (lock)
              await new Promise<void>((done) =>
                window.addEventListener('pagehide', () => done(), { once: true }),
              )
          })
          .catch(reject)
      })
    }
    sessionStorage.setItem(seen, ownLease ? tabId : crypto.randomUUID())
    const resume = continuing && ownLease && serverWorkspaces.rows.value.some((r) => r.id === prior)
    const id = resume ? prior! : (await createWorkspace()).id
    const sheet = await api<Sheet>('GET', '/' + id)
    cells = sheet.snapshots
    serverWorkspaces.active.value = id
    sessionStorage.setItem(pointer, id)
    await refreshWorkspaceList()
  }
  if (navigator.locks) await navigator.locks.request('po:open-workspace', acquire)
  else await acquire()
}
async function put(mode: string, value: unknown) {
  if (departing) return
  const id = serverWorkspaces.active.value
  const prev = cells[mode]?.revision ?? 0
  try {
    const reply = await api<{ revision: number }>('PUT', '/' + id + '/snapshot/' + mode, {
      revision: prev,
      value,
    })
    cells[mode] = { revision: reply.revision, value: copy(value) }
    return
  } catch (e) {
    if (!(e instanceof RequestFault) || ![404, 409].includes(e.status)) throw e
  }
  // Another tab edited/deleted this exact text after our read. Keep both versions.
  const snapshot = Object.fromEntries(Object.entries(cells).map(([m, c]) => [m, c.value]))
  snapshot[mode] = value
  const recovered = await api<Sheet>('POST', '/recover', { id: crypto.randomUUID(), snapshots: snapshot })
  cells = recovered.snapshots
  serverWorkspaces.active.value = recovered.info.id
  sessionStorage.setItem(pointer, recovered.info.id)
  serverWorkspaces.recovered.value = true
  broadcast()
  await refreshWorkspaceList()
}
export async function connectServerWorkspaces(service: IPreferenceService): Promise<IPreferenceService> {
  if (
    typeof window === 'undefined' ||
    (window as Window & { runtime_config?: { SERVER_WORKSPACES?: boolean } }).runtime_config
      ?.SERVER_WORKSPACES !== true
  )
    return service
  listen()
  await initServerSession()
  serverWorkspaces.enabled.value = true
  // Only workspace modes and their explicit editing/run receipts reach the server. Credentials, history,
  // user assets and the complete legacy export stay in the original browser store.
  const scoped: IPreferenceService = new Proxy(service, {
    get(target, prop) {
      if (prop === 'get')
        return async <T>(key: string, def: T) => {
          const m = modeFor(key)
          return m ? copy(cells[m]?.value ?? def) : target.get(key, def)
        }
      if (prop === 'set' || prop === 'delete')
        return async (key: string, value: unknown) => {
          const m = modeFor(key)
          if (!m) return prop === 'delete' ? target.delete(key) : target.set(key, value)
          await queue(() => put(m, prop === 'delete' ? null : copy(value)))
        }
      if (prop === 'compareAndSet')
        return async (key: string, expected: unknown, value: unknown) => {
          const m = modeFor(key)
          if (!m) return target.compareAndSet?.(key, expected, value) ?? false
          return queue(async () => {
            if (!same(cells[m]?.value ?? null, expected ?? null)) return false
            await put(m, copy(value))
            return true
          })
        }
      if (prop === 'readSnapshot')
        return async <T>(key: string, def: T) => {
          const m = modeFor(key)
          if (!m) return target.readSnapshot!(key, def)
          const original = copy(cells[m]?.value ?? null)
          return {
            result: { ok: true, value: copy(original ?? def) },
            removeIfUnchanged: () => scoped.compareAndSet!(key, original, null),
          }
        }
      const v = Reflect.get(target, prop, target)
      return typeof v === 'function' ? v.bind(target) : v
    },
  })
  named.add(scoped)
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
  const sheet = await api<Sheet>('POST', '/recover', { id: crypto.randomUUID(), snapshots: snapshot })
  await refreshWorkspaceList()
  broadcast()
  return sheet.info.id
}
