import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import preflight from './release-preflight.js'
import policyModule from './release-channel.js'
import syncModule from './sync-versions.js'

const {
  releaseChannel,
  validateVersions,
  validateSource,
  assertForwardStable,
  assertReleaseState,
  readRemoteReleases,
} = policyModule
const { syncVersions } = syncModule
const read = (file) => fs.readFileSync(file, 'utf8')
const { verifyAssets, verifyImages, verifyRelease } = preflight

test('remote history projects metadata before capture and keeps later-page publication guards', () => {
  const releases = readRemoteReleases(
    { GITHUB_REPOSITORY: 'owner/repo' },
    process.cwd(),
    (bin, args, options) => {
      assert.equal(bin, 'gh')
      assert.ok(args.includes('--paginate'))
      assert.ok(!args.includes('--slurp'), 'gh does not support --slurp with --jq')
      assert.equal(args[args.indexOf('--jq') + 1], '.[] | {tag_name, draft, prerelease} | @json')
      assert.equal(options.encoding, 'utf8')
      return (
        [
          { tag_name: 'v2.11.13', draft: false, prerelease: false },
          { tag_name: 'v2.12.0-beta.1', draft: false, prerelease: true },
          { tag_name: 'v2.12.0', draft: false, prerelease: false },
        ]
          .map((r) => JSON.stringify(r))
          .join('\r\n') + '\r\n'
      )
    },
  )
  assert.throws(() => assertReleaseState(releaseChannel('2.12.0-beta.1'), releases), /published release/)
  assert.throws(() => assertReleaseState(releaseChannel('2.11.14'), releases), /newer/)
})

test('remote history handles empty repositories and refuses malformed state or command failure', () => {
  const env = { GITHUB_REPOSITORY: 'owner/repo' }
  assert.deepEqual(
    readRemoteReleases(env, '.', () => ''),
    [],
  )
  assert.throws(() => readRemoteReleases(env, '.', () => '{broken'), SyntaxError)
  assert.throws(
    () =>
      readRemoteReleases(env, '.', () => {
        throw new Error('API unavailable')
      }),
    /API unavailable/,
  )
  const invalid = readRemoteReleases(env, '.', () => '{"tag_name":"v2.12.0-beta.1"}\n')
  assert.throws(
    () => assertReleaseState(releaseChannel('2.12.0-beta.1'), invalid),
    /Invalid GitHub release state/,
  )
})

for (const version of [
  '2.12.0-beta.1',
  '2.12.0-alpha.2',
  '2.12.0-rc.1',
  '2.12.0-preview.3',
  '2.12.0-hotfix.1',
]) {
  test(`${version} cannot promote a stable image or GitHub release`, () => {
    const result = releaseChannel(`v${version}`)
    assert.equal(result.isPrerelease, true)
    assert.deepEqual(result.imageTags, [version])
    assert.equal(result.extensionVersion, '2.12.0')
  })
}

test('stable version selects version and latest tags', () => {
  assert.deepEqual(releaseChannel('v2.12.0').imageTags, ['2.12.0', 'latest'])
  assert.equal(releaseChannel('2.12.0').isPrerelease, false)
})

test('invalid versions cannot reach output files or image tags', () => {
  for (const input of [
    '',
    'v',
    'vv2.12.0',
    '2.12',
    '02.12.0',
    '2.12.0-beta.01',
    '2.12.0+build.1',
    '2.12.0\nlatest=true',
    '2.12.0;echo hi',
    '2.12.0-foo/',
    '65536.0.0',
    '0.0.0',
    `2.12.0-${'a'.repeat(130)}`,
  ]) {
    assert.throws(() => releaseChannel(input), undefined, input)
  }
})

test('tag/root/desktop/extension mismatch fails closed', () => {
  const root = { version: '2.12.0-beta.1' }
  const ext = { version: '2.12.0', version_name: root.version }
  assert.equal(validateVersions(root, root, ext, 'v2.12.0-beta.1').isPrerelease, true)
  assert.throws(() => validateVersions(root, { version: '2.11.13' }, ext, root.version))
  assert.throws(() => validateVersions(root, root, ext, '2.12.0'))
  assert.throws(() => validateVersions(root, root, { version: root.version }, root.version))
  assert.throws(() => validateVersions(root, root, { version: '2.12.0' }, root.version))
})

test('stable aliases cannot move backward, but previews do not change aliases', () => {
  for (const version of ['2.11.13', '2.12.0']) {
    assert.throws(() => assertForwardStable(releaseChannel(version), ['v2.12.0']))
  }
  assert.doesNotThrow(() => assertForwardStable(releaseChannel('2.13.0'), ['v2.12.0', 'v2.13.0-beta.1']))
  assert.doesNotThrow(() => assertForwardStable(releaseChannel('2.12.0-beta.2'), ['v2.13.0']))
})

test('resumed jobs reject published versions, missing drafts and stale stable releases', () => {
  const stable = releaseChannel('2.12.0')
  const beta = releaseChannel('2.12.0-beta.1')
  const row = (tag_name, draft, prerelease) => ({ tag_name, draft, prerelease })
  assert.throws(() => assertReleaseState(beta, [row(beta.tag, false, true)], true))
  assert.throws(() => assertReleaseState(stable, [], true))
  assert.throws(() =>
    assertReleaseState(stable, [row(stable.tag, true, false), row('v2.13.0', false, false)], true),
  )
  assert.throws(() => assertReleaseState(beta, [row(beta.tag, true, false)], true))
  assert.throws(() => assertReleaseState(stable, [{ tag_name: stable.tag }]))
  assert.doesNotThrow(() => assertReleaseState(stable, [row('v2.11.13', false, false)]))
  assert.doesNotThrow(() => assertReleaseState(beta, [row(beta.tag, true, true)], true))
})

function fixture(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'po-release-policy-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const write = (file, content) => {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true })
    fs.writeFileSync(path.join(dir, file), JSON.stringify(content, null, 2) + '\n')
  }
  const git = (args) =>
    execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  write('package.json', { version: '2.12.0-beta.1' })
  write('packages/desktop/package.json', { version: '2.11.13', name: 'desktop' })
  write('packages/extension/public/manifest.json', { version: '2.11.13', manifest_version: 3 })
  write('packages/mcp-server/package.json', { version: '0.2.0-beta.5', name: '@prompt-optimizer/mcp-server' })
  return { dir, write, git }
}

test('version sync produces a valid beta extension and clears its name on stable transition', (t) => {
  const { dir, write } = fixture(t)
  syncVersions(dir)
  const extension = () => JSON.parse(read(path.join(dir, 'packages/extension/public/manifest.json')))
  assert.deepEqual(extension(), { version: '2.12.0', manifest_version: 3, version_name: '2.12.0-beta.1' })
  assert.equal(JSON.parse(read(path.join(dir, 'packages/mcp-server/package.json'))).version, '2.12.0-beta.1')
  write('package.json', { version: '2.12.0' })
  syncVersions(dir)
  assert.deepEqual(extension(), { version: '2.12.0', manifest_version: 3 })
  assert.equal(JSON.parse(read(path.join(dir, 'packages/desktop/package.json'))).name, 'desktop')
  assert.equal(JSON.parse(read(path.join(dir, 'packages/mcp-server/package.json'))).version, '2.12.0')
})

test('real Git tags must resolve to the exact tested source; missing tags and moved HEAD fail', (t) => {
  const { dir, write, git } = fixture(t)
  syncVersions(dir)
  git(['init', '-q'])
  git(['add', '.'])
  git([
    '-c',
    'user.name=Release Test',
    '-c',
    'user.email=release@example.invalid',
    'commit',
    '-qm',
    'fixture',
  ])
  const sha = git(['rev-parse', 'HEAD'])
  assert.throws(() => validateSource(dir, '2.12.0-beta.1', sha))
  git([
    '-c',
    'user.name=Release Test',
    '-c',
    'user.email=release@example.invalid',
    'tag',
    '-a',
    'v2.12.0-beta.1',
    '-m',
    'fixture',
  ])
  assert.equal(validateSource(dir, '2.12.0-beta.1', sha).sha, sha)
  const output = path.join(dir, 'github-output')
  execFileSync(process.execPath, [path.resolve('scripts/release-channel.js')], {
    cwd: dir,
    encoding: 'utf8',
    env: { ...process.env, RELEASE_VERSION: 'v2.12.0-beta.1', RELEASE_SHA: sha, GITHUB_OUTPUT: output },
  })
  assert.match(read(output), /^is_prerelease=true$/m)
  assert.match(read(output), /^extension_version=2\.12\.0$/m)
  assert.ok(read(output).includes(`source_sha=${sha}\n`))
  assert.throws(() => validateSource(dir, '2.12.0-beta.1', '0'.repeat(40)))
  write('other.json', { changed: true })
  git(['add', '.'])
  git(['-c', 'user.name=Release Test', '-c', 'user.email=release@example.invalid', 'commit', '-qm', 'moved'])
  assert.throws(() => validateSource(dir, '2.12.0-beta.1'))
})

test('daily repository gate runs release policy and release notes tests', () => {
  const gate = JSON.parse(read('package.json')).scripts['test:repo']
  for (const file of ['scripts/release-channel.test.mjs', 'scripts/release-notes.test.mjs']) {
    assert.ok(gate.split(/\s+/).includes(file))
  }
})

const digest = 'sha256:' + 'b'.repeat(64)
const mirrors = ['registry.example/one/app', 'mirror.example/two/app']
function artifacts(dir, policy) {
  const base = 'PromptOptimizer-' + policy.version + '-'
  const names = ['x64', 'arm64'].flatMap((a) =>
    ['exe', 'zip', 'exe.blockmap'].map((e) => base + 'win-' + a + '.' + e),
  )
  names.push(
    base + 'mac-x64.dmg',
    base + 'mac-x64.zip',
    base + 'mac-x64.zip.blockmap',
    base + 'linux-x86_64.AppImage',
    'latest-linux.yml',
    'PromptOptimizer-chrome-extension-' + policy.tag + '.zip',
  )
  names.forEach((name) => fs.writeFileSync(path.join(dir, name), 'artifact'))
  fs.writeFileSync(
    path.join(dir, 'latest.yml'),
    JSON.stringify({
      version: policy.version,
      files: ['x64', 'arm64'].map((a) => ({ url: base + 'win-' + a + '.exe' })),
    }),
  )
  return names
}

function registryReader(calls, { mismatched, arches = ['amd64', 'arm64'] } = {}) {
  return (bin, args) => {
    calls.push([bin, ...args])
    assert.equal(bin, 'docker')
    assert.deepEqual(args.slice(0, 3), ['buildx', 'imagetools', 'inspect'])
    if (args[4] === '--format') {
      assert.equal(args[5], '{{.Manifest.Digest}}')
      return args[3].startsWith(mismatched + ':') ? 'sha256:' + 'c'.repeat(64) : digest
    }
    assert.equal(args[4], '--raw')
    assert.ok(args[3].endsWith('@' + digest))
    return JSON.stringify({
      manifests: arches.map((architecture) => ({ platform: { os: 'linux', architecture } })),
    })
  }
}

test('manual Docker preflight requires every platform and extension artifact for the requested version', (t) => {
  const { dir } = fixture(t)
  const policy = releaseChannel('2.12.0-beta.1')
  const files = artifacts(dir, policy)
  assert.doesNotThrow(() => verifyAssets(dir, policy))
  for (const [needle, reason] of [
    ['-win-arm64.exe.blockmap', 'Windows'],
    ['-mac-x64.dmg', 'macOS'],
    ['-linux-x86_64.AppImage', 'Linux'],
    ['extension-', 'extension'],
  ]) {
    const file = path.join(
      dir,
      files.find((n) => n.includes(needle)),
    )
    fs.writeFileSync(file, '')
    assert.throws(() => verifyAssets(dir, policy), /Missing release asset/, reason)
    fs.writeFileSync(file, 'artifact')
  }
  assert.throws(() => verifyAssets(dir, releaseChannel('2.12.0')), /Missing release asset/)
  const meta = path.join(dir, 'latest.yml')
  const missingArch = JSON.parse(read(meta))
  missingArch.files.pop()
  fs.writeFileSync(meta, JSON.stringify(missingArch))
  assert.throws(() => verifyAssets(dir, policy), /both installers/)
})

test('release preflight fails before touching registries if inputs are not the tested and tagged source', (t) => {
  const { dir, git } = fixture(t)
  syncVersions(dir)
  const actor = ['-c', 'user.name=Release Test', '-c', 'user.email=release@example.invalid']
  git(['init', '-q'])
  git(['add', '.'])
  git([...actor, 'commit', '-qm', 'fixture'])
  const policy = releaseChannel('2.12.0-beta.1')
  git(['tag', policy.tag])
  artifacts(dir, policy)
  let queries = 0
  const calls = []
  const options = {
    cwd: dir,
    dir,
    digest,
    images: mirrors,
    env: {
      RELEASE_VERSION: policy.tag,
      GITHUB_REPOSITORY: 'owner/repo',
      RELEASE_SHA: git(['rev-parse', 'HEAD']),
    },
    run(bin, args) {
      if (bin === 'gh') {
        queries++
        return JSON.stringify({ tag_name: policy.tag, draft: true, prerelease: true })
      }
      return registryReader(calls)(bin, args)
    },
  }
  for (const sha of ['', '0'.repeat(40)]) {
    assert.throws(
      () => verifyRelease({ ...options, env: { ...options.env, RELEASE_SHA: sha } }),
      /revision|commit must match/,
    )
    assert.equal(queries, 0)
    assert.equal(calls.length, 0)
  }
  assert.throws(() => verifyRelease(options), /Release notes validation failed/)
  assert.equal(queries, 0)
  assert.equal(calls.length, 0)
  assert.deepEqual(
    verifyRelease({
      ...options,
      readNotes(input) {
        assert.deepEqual(input, { cwd: dir, version: policy.version })
        return { ok: true, errors: [] }
      },
    }),
    [policy.version],
  )
  assert.equal(queries, 1)
  assert.equal(calls.length, mirrors.length * 2)
})

test('both registry version tags must resolve to one digest containing both Linux platforms', () => {
  const policy = releaseChannel('2.12.0')
  const calls = []
  verifyImages(policy, digest, mirrors, registryReader(calls))
  for (const name of mirrors) {
    assert.ok(calls.some((args) => args.includes(name + ':' + policy.version)))
    assert.ok(calls.some((args) => args.includes(name + '@' + digest)))
  }
  assert.throws(
    () => verifyImages(policy, digest, mirrors, registryReader([], { arches: ['amd64'] })),
    /arm64/,
  )
  assert.throws(() => verifyImages(policy, digest, [mirrors[0], mirrors[0]], registryReader([])), /distinct/)
})

test('a mismatched registry digest fails closed without mutation or latest-tag promotion', () => {
  const calls = []
  assert.throws(
    () =>
      verifyImages(
        releaseChannel('2.12.0'),
        digest,
        mirrors,
        registryReader(calls, { mismatched: mirrors[1] }),
      ),
    /Registry digest mismatch/,
  )
  assert.equal(calls.length, 3)
  assert.ok(calls.every((args) => args[3] === 'inspect'))
  assert.ok(calls.every((args) => !args.some((arg) => arg.endsWith(':latest'))))
})

test('published releases remain immutable and preview metadata is never latest', () => {
  for (const [version, preview] of [
    ['2.12.0', false],
    ['2.12.0-beta.1', true],
  ]) {
    const p = releaseChannel(version)
    const draft = { tag_name: p.tag, draft: true, prerelease: preview }
    assert.doesNotThrow(() => assertReleaseState(p, [draft], true))
    assert.throws(() => assertReleaseState(p, [{ ...draft, draft: false }], true), /overwrite/)
    assert.throws(() => assertReleaseState(p, [{ ...draft, prerelease: !preview }], true), /mismatch/)
    assert.equal(p.imageTags.includes('latest'), !preview)
  }
  assert.match(read('packages/desktop/config/constants.js'), /allowPrerelease: false/)
})

test('a missing or inaccessible remote draft blocks validation rather than silently promoting', () => {
  const policy = releaseChannel('2.12.0')
  const env = { GITHUB_REPOSITORY: 'owner/repo' }
  const existing = { tag_name: policy.tag, draft: true, prerelease: false }
  for (const state of [[], [existing]]) {
    const rows = readRemoteReleases(env, '.', (_bin, args) => {
      assert.ok(args.includes('repos/owner/repo/releases'))
      return state.map((row) => JSON.stringify(row)).join('\n')
    })
    if (state.length) assert.doesNotThrow(() => assertReleaseState(policy, rows, true))
    else assert.throws(() => assertReleaseState(policy, rows, true), /existing draft/)
  }
  assert.throws(
    () =>
      readRemoteReleases(env, '.', () => {
        throw Error('Forbidden')
      }),
    /Forbidden/,
  )
})
