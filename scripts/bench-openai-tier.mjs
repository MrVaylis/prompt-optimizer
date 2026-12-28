// Run after `pnpm build:core`. Measures local SDK dispatch, not provider speed.
import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'
import { TextAdapterRegistry } from '../packages/core/dist/index.js'

const adapter = new TextAdapterRegistry().getAdapter('openai')
const model = adapter.buildDefaultModel('gpt-5.6-terra')
const messages = [{ role: 'user', content: 'fixture' }]
const fetchBefore = globalThis.fetch
const samples = new Map()
let expected
let requests = 0

try {
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input)
    assert.equal(url.origin, 'https://fixture.invalid')
    const isResponses = url.pathname.endsWith('/responses')
    assert.equal(url.pathname, expected.style === 'responses' ? '/v1/responses' : '/v1/chat/completions')
    const payload = JSON.parse(init.body)
    assert.equal(payload.service_tier, expected.fast ? 'fast' : undefined)
    assert.equal(isResponses ? payload.reasoning.effort : payload.reasoning_effort, 'medium')
    requests++
    const body = isResponses ? { output: [], output_text: 'ok' } : { choices: [{ message: { content: 'ok' } }] }
    return Response.json({ ...body, service_tier: expected.fast ? 'priority' : 'default' })
  }
  // Interleave after warm-up so each route samples the same process conditions.
  for (let round = -20; round < 500; round++) {
    for (const style of ['responses', 'chat_completions']) {
      for (const fast of round % 2 ? [true, false] : [false, true]) {
        expected = { style, fast }
        const config = {
          id: 'fixture', name: 'fixture', enabled: true,
          providerMeta: adapter.getProvider(), modelMeta: model,
          connectionConfig: { baseURL: 'https://fixture.invalid/v1', apiKey: 'fixture', requestStyle: style },
          paramOverrides: { reasoning_effort: 'medium', ...(fast ? { service_tier: 'fast' } : {}) },
        }
        const start = performance.now()
        const reply = await adapter.sendMessage(messages, config)
        const elapsed = performance.now() - start
        assert.equal(reply.metadata?.serviceTier, fast ? 'priority' : 'default')
        if (round < 0) continue
        const key = `${style}/${fast ? 'fast' : 'inherit'}`
        if (!samples.has(key)) samples.set(key, [])
        samples.get(key).push(elapsed)
      }
    }
  }
  assert.equal(requests, 2080)
  for (const [label, values] of samples) {
    values.sort((a, b) => a - b)
    const percentile = p => values[Math.ceil(values.length * p) - 1].toFixed(3)
    console.log(`${label}: n=${values.length}, p50=${percentile(0.5)} ms, p95=${percentile(0.95)} ms`)
  }
} finally {
  globalThis.fetch = fetchBefore
}
