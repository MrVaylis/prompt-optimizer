import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import { load } from 'js-yaml'
import { fileURLToPath } from 'node:url'
import { checkWorkspaceDeploy } from './check-workspace-deploy.mjs'

const dataDir = '/var/lib/prompt-optimizer/sessions'
const bindSource = '/persistent/sessions'
const config = () => ({
  services: {
    'prompt-optimizer': {
      environment: { WORKSPACE_DATA_DIR: dataDir },
      volumes: [{ type: 'bind', source: bindSource, target: dataDir }],
      healthcheck: {
        test: [
          'CMD-SHELL',
          "curl -fsS http://127.0.0.1:80/healthz && curl -fsS -H 'X-Workspace-Client: 1' http://127.0.0.1:3000/api/workspaces/ready",
        ],
      },
    },
  },
})
const service = (model) => model.services['prompt-optimizer']

test('accepts a writable persistent bind or named volume with workspace readiness', () => {
  const model = config()
  assert.doesNotThrow(() => checkWorkspaceDeploy(model, bindSource))
  service(model).volumes[0] = { type: 'volume', source: 'workspace-data', target: dataDir }
  assert.doesNotThrow(() => checkWorkspaceDeploy(model))
})

const invalidConfigs = {
  'stale shell-only service': (s) => {
    delete s.environment.WORKSPACE_DATA_DIR
  },
  'missing mount': (s) => {
    s.volumes = []
  },
  'wrong target': (s) => {
    s.volumes[0].target = '/other'
  },
  'readonly mount': (s) => {
    s.volumes[0].read_only = true
  },
  'temporary mount': (s) => {
    s.volumes[0].type = 'tmpfs'
  },
  'wrong bind source': (s) => {
    s.volumes[0].source = '/other'
  },
  'shell-only health': (s) => {
    s.healthcheck.test = ['CMD', 'curl', '/healthz']
  },
  'disabled health check': (s) => {
    s.healthcheck.disable = true
  },
  'missing client header': (s) => {
    s.healthcheck.test = ['CMD-SHELL', 'curl /healthz && curl /api/workspaces/ready']
  },
  'ambiguous mount': (s) => { s.volumes.push({ ...s.volumes[0], source: '/other' }) },
}

for (const [name, mutate] of Object.entries(invalidConfigs)) {
  test('rejects ' + name, () => {
    const model = config()
    mutate(service(model))
    assert.throws(() => checkWorkspaceDeploy(model, bindSource))
  })
}

test('the repository Compose keeps both persistence and readiness checks', async () => {
  const compose = load(await readFile(new URL('../docker/docker-compose.yml', import.meta.url), 'utf8'))
  const s = service(compose)
  assert.ok(s.environment.includes('WORKSPACE_DATA_DIR=' + dataDir))
  assert.ok(s.volumes.includes('prompt-workspaces:' + dataDir))
  const model = config()
  service(model).volumes[0] = { type: 'volume', source: 'prompt-workspaces', target: dataDir }
  service(model).healthcheck = s.healthcheck
  assert.doesNotThrow(() => checkWorkspaceDeploy(model))
})

test('CLI fails without printing malformed Compose or credentials', () => {
  const script = new URL('./check-workspace-deploy.mjs', import.meta.url)
  const model = config()
  service(model).environment = { ACCESS_PASSWORD: 'private-test-value' }
  const result = spawnSync(process.execPath, [fileURLToPath(script)], { input: JSON.stringify(model), encoding: 'utf8' })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /preflight FAIL/)
  assert.doesNotMatch(result.stdout + result.stderr, /private-test-value/)
})
