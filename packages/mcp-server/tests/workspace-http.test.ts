import express from 'express'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { AddressInfo } from 'node:net'
import { describe, it, expect } from 'vitest'
import { registerWorkspaceRoutes } from '../src/workspace-http'

async function openSite(dir: string) {
  const app = express(),
    closeStore = registerWorkspaceRoutes(app, dir)
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return {
    api: 'http://127.0.0.1:' + (server.address() as AddressInfo).port + '/api/workspaces',
    close: async () => {
      server.closeAllConnections()
      await new Promise<void>((ok) => server.close(() => ok()))
      closeStore()
    },
  }
}
describe('persistent workspace HTTP lifecycle', () => {
  it('opens a private namespace; current-mode text, name and policy survive a real server restart', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'optimizer-http-'))
    let site = await openSite(dir)
    try {
      const headers: Record<string, string> = {
        'x-workspace-client': '1',
        'content-type': 'application/json',
      }
      expect((await fetch(site.api, { headers })).status).toBe(401)
      expect(await (await fetch(site.api + '/ready', { headers })).json()).toEqual({ ready: true })
      const open = await fetch(site.api + '/open', { method: 'POST', headers })
      expect(open.ok).toBe(true)
      expect(open.headers.get('cache-control')).toContain('no-store')
      const cookie = open.headers.get('set-cookie')!
      expect(cookie).toMatch(/HttpOnly/i)
      expect(cookie).toMatch(/SameSite=Strict/i)
      headers.cookie = cookie.split(';')[0]!
      const id = randomUUID()
      const put = (url: string, body: unknown, method = 'PUT') =>
        fetch(site.api + url, { method, headers, body: JSON.stringify(body) })
      expect((await put('', { id }, 'POST')).status).toBe(200)
      expect(
        (await put('/' + id + '/snapshot/basic-user', { revision: 0, value: { prompt: 'synthetic only' } }))
          .status,
      ).toBe(200)
      expect((await put('/' + id, { revision: 2, name: 'Длительная сессия' })).status).toBe(200)
      expect((await put('/policy', { ttl: 168 })).status).toBe(200)
      await site.close()
      site = await openSite(dir)
      const sheet = await (await fetch(site.api + '/' + id, { headers })).json()
      expect(sheet.info.name).toBe('Длительная сессия')
      expect(sheet.snapshots['basic-user'].value.prompt).toBe('synthetic only')
      expect((await (await fetch(site.api, { headers })).json()).ttl).toBe(168)
      expect(statSync(join(dir, 'workspaces.sqlite')).mode & 0o777).toBe(0o600)
    } finally {
      await site.close()
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
