import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'

test(
  'actual Docker entrypoint serves stored workspaces without a model key and survives restart',
  { timeout: 30000 },
  async () => {
    const dir = await mkdtemp(join(tmpdir(), 'optimizer-bundle-')),
      reserve = createServer()
    reserve.listen(0, '127.0.0.1')
    await once(reserve, 'listening')
    const port = reserve.address().port
    await new Promise((ok) => reserve.close(ok))
    const url = 'http://127.0.0.1:' + port,
      headers = { 'X-Workspace-Client': '1', 'Content-Type': 'application/json' }
    let proc
    const stop = async () => {
      if (proc && proc.exitCode === null && proc.signalCode === null) {
        const exit = once(proc, 'exit')
        proc.kill()
        await exit
      }
    }
    const launch = async () => {
      proc = spawn(
        process.execPath,
        [
          fileURLToPath(new URL('../dist/docker/start.cjs', import.meta.url)),
          '--transport=http',
          '--port=' + port,
        ],
        {
          cwd: dir,
          env: {
            PATH: process.env.PATH,
            HOME: dir,
            NODE_ENV: 'production',
            MCP_LOG_LEVEL: 'warn',
            WORKSPACE_DATA_DIR: dir,
          },
          stdio: 'ignore',
        },
      )
      for (let i = 0; i < 100; i++) {
        assert.equal(proc.exitCode, null, 'Storage-only process exited before readiness')
        const ready = await fetch(url + '/api/workspaces/ready', { headers }).catch(() => null)
        if (ready?.ok) return
        await new Promise((ok) => setTimeout(ok, 80))
      }
      assert.fail('Storage-only startup did not reach readiness')
    }
    try {
      await launch()
      const open = await fetch(url + '/api/workspaces/open', { method: 'POST', headers })
      assert.equal(open.status, 200)
      headers.Cookie = open.headers.get('set-cookie').split(';')[0]
      const id = randomUUID(),
        post = async (path, method, payload) =>
          await fetch(url + '/api/workspaces' + path, { method, headers, body: JSON.stringify(payload) })
      assert.equal((await post('', 'POST', { id })).status, 200)
      assert.equal(
        (
          await post('/' + id + '/snapshot/basic-user', 'PUT', {
            revision: 0,
            value: { prompt: 'local example' },
          })
        ).status,
        200,
      )
      await stop()
      await launch()
      const get = await fetch(url + '/api/workspaces/' + id, { headers })
      assert.equal((await get.json()).snapshots['basic-user'].value.prompt, 'local example')
      const health = await (await fetch(url + '/healthz')).json()
      assert.equal(health.mcp, 'unconfigured')
      assert.equal((await fetch(url + '/mcp', { method: 'POST' })).status, 503)
    } finally {
      await stop()
      await rm(dir, { recursive: true, force: true })
    }
  },
)
