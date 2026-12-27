// Manual, read-only gate. It never logs in, builds, uploads, promotes or publishes.
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const { load: parseYaml } = require('js-yaml')
const { validateReleaseArtifacts } = require('./release-notes')
const { validateSource, readRemoteReleases, assertReleaseState } = require('./release-channel')

function verifyAssets(dir, policy) {
  const available = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && fs.statSync(path.join(dir, entry.name)).size > 0)
    .map((entry) => entry.name)
  const base = 'PromptOptimizer-' + policy.version + '-'
  const required = ['x64', 'arm64'].flatMap((arch) =>
    ['exe', 'zip', 'exe.blockmap'].map((ext) => [base + 'win-' + arch + '.' + ext]),
  )
  const forArch = (os, exts) =>
    (os === 'linux' ? ['x64', 'x86_64', 'arm64', 'aarch64'] : ['x64', 'arm64', 'universal']).flatMap((a) =>
      exts.map((e) => base + os + '-' + a + '.' + e),
    )
  required.push(
    ['latest.yml'],
    ['latest-linux.yml', 'latest-linux-arm64.yml', 'latest-linux-x64.yml'],
    forArch('mac', ['zip.blockmap']),
    forArch('mac', ['zip']),
    forArch('mac', ['dmg']),
    forArch('linux', ['AppImage', 'zip']),
    [
      'PromptOptimizer-chrome-extension-' + policy.tag + '.zip',
      'PromptOptimizer-chrome-extension-' + policy.version + '.zip',
    ],
  )
  for (const alternatives of required) {
    if (!alternatives.some((name) => available.includes(name)))
      throw Error('Missing release asset: ' + alternatives.join(' or '))
  }
  const metadata = parseYaml(fs.readFileSync(path.join(dir, 'latest.yml'), 'utf8'))
  if (
    metadata?.version !== policy.version ||
    !Array.isArray(metadata.files) ||
    ['x64', 'arm64'].some((arch) => !metadata.files.some((f) => f?.url === base + 'win-' + arch + '.exe'))
  ) {
    throw Error('Windows updater metadata must name both installers for this version')
  }
}

function verifyImages(policy, digest, images, run = execFileSync) {
  if (!/^sha256:[0-9a-f]{64}$/.test(digest)) throw Error('Invalid expected OCI digest')
  if (
    images.length < 2 ||
    new Set(images).size !== images.length ||
    images.some((name) => !/^[a-z0-9][a-z0-9.-]*(?::[0-9]+)?(?:\/[a-z0-9]+(?:[._-][a-z0-9]+)*)+$/.test(name))
  ) {
    throw Error('Provide distinct, untagged registry image names')
  }
  const options = { encoding: 'utf8', timeout: 30000, stdio: ['ignore', 'pipe', 'pipe'] }
  for (const image of images) {
    const inspect = (...args) => run('docker', ['buildx', 'imagetools', 'inspect', ...args], options)
    const actual = inspect(image + ':' + policy.version, '--format', '{{.Manifest.Digest}}').trim()
    if (actual !== digest) throw Error('Registry digest mismatch: ' + image)
    const index = JSON.parse(inspect(image + '@' + digest, '--raw'))
    const platforms = new Set(
      (index.manifests || []).map((m) => m.platform?.os + '/' + m.platform?.architecture),
    )
    for (const arch of ['amd64', 'arm64']) {
      if (!platforms.has('linux/' + arch)) throw Error('Missing Linux architecture: ' + arch)
    }
  }
}

function verifyRelease({
  cwd,
  env,
  dir,
  digest,
  images,
  run = execFileSync,
  readNotes = validateReleaseArtifacts,
}) {
  if (!/^[\da-f]{40}$|^[\da-f]{64}$/.test(env.RELEASE_SHA || ''))
    throw Error('Expected the tested Git revision')
  const policy = validateSource(cwd, env.RELEASE_VERSION, env.RELEASE_SHA)
  const notes = readNotes({ cwd, version: policy.version })
  if (!notes.ok) throw Error('Release notes validation failed: ' + notes.errors.join('; '))
  verifyAssets(dir, policy)
  assertReleaseState(policy, readRemoteReleases(env, cwd, run), true)
  verifyImages(policy, digest, images, run)
  return policy.imageTags
}

if (require.main === module) {
  try {
    const [dir, digest, ...images] = process.argv.slice(2)
    if (!dir || !digest || !images.length)
      throw Error('Usage: release-preflight.js ARTIFACT_DIRECTORY DIGEST REGISTRY/IMAGE REGISTRY/IMAGE ...')
    const tags = verifyRelease({ cwd: process.cwd(), env: process.env, dir, digest, images })
    console.log('Verified image tags for the checked release:', tags.join(', '))
  } catch (e) {
    console.error(e.message)
    process.exitCode = 1
  }
}
module.exports = { verifyAssets, verifyImages, verifyRelease }
