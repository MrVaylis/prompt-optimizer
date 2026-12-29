import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

/** Validate the resolved Compose model, not an image or a stale source file. */
export function checkWorkspaceDeploy(config, expectedBindSource) {
  const service = config?.services?.['prompt-optimizer']
  if (!service) throw new Error('Missing prompt-optimizer service')

  const directory = service.environment?.WORKSPACE_DATA_DIR
  if (typeof directory !== 'string' || !directory.startsWith('/') || directory === '/') {
    throw new Error('WORKSPACE_DATA_DIR is missing or invalid')
  }
  const mounts = (service.volumes ?? []).filter((volume) => volume.target === directory)
  const mount = mounts[0]
  if (
    mounts.length !== 1 ||
    !['bind', 'volume'].includes(mount.type) ||
    typeof mount.source !== 'string' ||
    !mount.source ||
    mount.read_only === true
  ) {
    throw new Error('The workspace directory needs one writable persistent mount')
  }
  if (expectedBindSource && (mount.type !== 'bind' || mount.source !== expectedBindSource)) {
    throw new Error('The workspace bind source differs from the expected persistent directory')
  }

  const health = service.healthcheck
  const command = Array.isArray(health?.test) ? health.test.join(' ') : health?.test
  if (
    health?.disable ||
    typeof command !== 'string' ||
    !command.includes('/healthz') ||
    !command.includes('/api/workspaces/ready') ||
    !/X-Workspace-Client:\s*1/i.test(command)
  ) {
    throw new Error('Health check must verify service and workspace readiness')
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    // Never echo Compose input: it can contain service credentials.
    let config
    try {
      config = JSON.parse(readFileSync(0, 'utf8'))
    } catch {
      throw new Error('Expected resolved Compose JSON on stdin')
    }
    checkWorkspaceDeploy(config, process.argv[2])
    console.log('Workspace deployment preflight PASS')
  } catch (error) {
    console.error('Workspace deployment preflight FAIL: ' + error.message)
    process.exitCode = 1
  }
}
