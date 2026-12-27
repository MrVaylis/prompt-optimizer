import { describe, it, expect } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { WorkspaceStore } from '../src/workspace-store'
const setup = (task: (store: WorkspaceStore, path: string, clock: { now: number }) => void) => {
  const path = mkdtempSync(join(tmpdir(), 'po-sessions-')),
    clock = { now: 1_000_000 },
    store = new WorkspaceStore(path, () => clock.now)
  try {
    task(store, path, clock)
  } finally {
    store.close()
    rmSync(path, { recursive: true, force: true })
  }
}
describe('persistent private workspaces', () => {
  it('starts fresh tabs blank with monotonic numbers and idempotent creation', () =>
    setup((s) => {
      expect(s.create('u', 'one').number).toBe(1)
      expect(s.create('u', 'one').number).toBe(1)
      s.write('u', 'one', 'basic-user', 0, { prompt: 'first' })
      expect(s.create('u', 'two').number).toBe(2)
      expect(s.load('u', 'two').snapshots).toEqual({})
      expect(s.catalog('v').sessions).toEqual([])
      expect(() => s.load('v', 'one')).toThrow()
      expect(() => s.remove('v', 'one', 2)).toThrow()
    }))
  it('retains mode revisions across processes and rejects an overwrite with stale content', () =>
    setup((s, path) => {
      s.create('u', 'one')
      s.write('u', 'one', 'pro-multi', 0, { text: 'one' })
      const next = new WorkspaceStore(path)
      try {
        expect(next.load('u', 'one').snapshots['pro-multi']).toEqual({ revision: 1, value: { text: 'one' } })
        next.write('u', 'one', 'pro-multi', 1, { text: 'two' })
        expect(() => s.write('u', 'one', 'pro-multi', 1, { text: 'mine' })).toThrow()
        expect(s.write('u', 'one', 'pro-multi', 1, { text: 'two' }).revision).toBe(2)
        s.recover('u', 'copy', { 'pro-multi': { text: 'mine' }, 'basic-user': { text: 'also mine' } })
        expect(next.load('u', 'one').snapshots['pro-multi'].value.text).toBe('two')
        expect(s.load('u', 'copy').snapshots['pro-multi'].value.text).toBe('mine')
      } finally {
        next.close()
      }
    }))
  it('honors expiry only for selected sessions, resets on activity, keeps forever', () =>
    setup((s, _p, clock) => {
      s.create('u', 'keep')
      s.policy('u', 48)
      s.create('u', 'limited')
      s.create('u', 'idle')
      clock.now += 47 * 3600000
      s.touch('u', 'limited')
      clock.now += 2 * 3600000
      s.expire()
      expect(s.catalog('u').sessions.map((r) => r.id)).toEqual(['keep', 'limited'])
      clock.now += 48 * 3600000
      s.expire()
      expect(s.catalog('u').sessions.map((r) => r.id)).toEqual(['keep'])
      expect(() => s.policy('u', 1)).toThrow()
    }))
  it('renames or closes the selected revision, without deleting another session', () =>
    setup((s) => {
      const a = s.create('u', 'a')
      s.create('u', 'b')
      const renamed = s.edit('u', 'a', a.revision, { name: 'Проект', ttl: 168 })
      expect(renamed.name).toBe('Проект')
      expect(() => s.remove('u', 'a', a.revision)).toThrow()
      s.remove('u', 'a', renamed.revision)
      expect(s.catalog('u').sessions.map((x) => x.id)).toEqual(['b'])
      expect(() => s.write('u', 'a', 'basic-user', 0, {})).toThrow()
    }))
  it('rejects keys outside workspace scopes, even on restore', () =>
    setup((s) => {
      s.create('u', 'a')
      expect(() => s.write('u', 'a', 'model-manager', 0, {})).toThrow()
      expect(() => s.recover('u', 'b', { 'secret-config': 'no' })).toThrow()
      expect(s.catalog('u').sessions.length).toBe(1)
    }))
})
