import { test, expect } from '@playwright/test'
import { addTextConnectionFixture } from '../helpers/text-connection-fixture'
import { selectModelConfiguration } from '../helpers/model-selector'
import { clickOptimizeButton, fillOriginalPrompt } from '../helpers/optimize'

const source = 'Compare two plans.\nKeep this line.'
const revised = 'Compare two plans by cost and time. Report the two tradeoffs.'
const dimensions = [
  'goalClarity',
  'instructionCompleteness',
  'structuralExecutability',
  'ambiguityControl',
  'robustness',
]
const assessment = (score: number) =>
  JSON.stringify({
    score: { overall: score, dimensions: dimensions.map((key) => ({ key, label: key, score })) },
    summary: 'Synthetic review',
    improvements: [],
    patchPlan: [],
  })
function gate() {
  let release!: () => void
  return {
    ready: new Promise<void>((r) => {
      release = r
    }),
    release: () => release(),
  }
}
test('Basic: source and result have separate concurrent requests and V0 reuses the saved source score', async ({
  page,
}) => {
  test.setTimeout(80000)
  const waitAuthor = gate(),
    waitSource = gate()
  const calls: string[] = [],
    unexpected: string[] = []
  const headers = {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': '*',
    'access-control-allow-headers': '*',
  }
  await page.route('**/*', async (route) => {
    const req = route.request(),
      url = new URL(req.url())
    if (url.origin === 'http://localhost:' + (process.env.E2E_PORT || '15555')) return route.continue()
    if (['localhost', '127.0.0.1'].includes(url.hostname) && req.method() === 'GET')
      return route.fulfill({ json: {}, headers })
    if (url.origin !== 'https://model-fixture.invalid') {
      unexpected.push(url.origin)
      return route.abort('blockedbyclient')
    }
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (req.method() === 'GET' && url.pathname === '/v1/models')
      return route.fulfill({
        headers,
        json: { object: 'list', data: [{ id: 'fixture-model', object: 'model', owned_by: 'fixture' }] },
      })
    if (req.method() !== 'POST' || url.pathname !== '/v1/chat/completions') {
      unexpected.push(url.pathname)
      return route.abort()
    }
    const body = req.postDataJSON()
    const user = body.messages.filter((m: { role: string }) => m.role === 'user').at(-1)?.content || ''
    const matched = user.match(/^\s*"workspacePrompt":\s*("(?:\\.|[^"\\])*")\s*,?$/mu)?.[1]
    const target = matched ? JSON.parse(matched) : undefined
    const authorMessages = body.messages.map((m: { content: string }) => m.content).join('\n')
    const includesSource = authorMessages.includes(source) || authorMessages.includes(JSON.stringify(source).slice(1, -1))
    const action =
      target === source
        ? 'source'
        : target === revised
          ? 'result'
          : !matched && includesSource
            ? 'author'
            : 'unexpected'
    calls.push(action)
    if (action === 'author') await waitAuthor.ready
    if (action === 'source') await waitSource.ready
    const response = action === 'author' ? revised : assessment(action === 'source' ? 63 : 92)
    const identity = { id: 'fixture', object: 'chat.completion.chunk', created: 1, model: 'fixture-model' }
    const rows = [
      {
        ...identity,
        choices: [{ index: 0, delta: { role: 'assistant', content: response }, finish_reason: null }],
      },
      { ...identity, choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] },
    ]
    await route.fulfill({
      headers,
      contentType: 'text/event-stream',
      body: rows.map((row) => 'data: ' + JSON.stringify(row) + '\n\n').join('') + 'data: [DONE]\n\n',
    })
  })
  await page.goto('/#/basic/user')
  const workspace = page.getByTestId('workspace').first()
  await expect(workspace).toBeVisible()
  await addTextConnectionFixture(page)
  for (const role of ['model', 'reviewer'])
    await selectModelConfiguration(
      page,
      page.getByTestId('basic-user-' + role + '-select'),
      /Test connection/,
    )
  await fillOriginalPrompt(page, 'basic-user', source)
  try {
    await clickOptimizeButton(page, 'basic-user')
    await expect.poll(() => [...calls].sort()).toEqual(['author', 'source'])
    await expect(page.getByTestId('original-review-entry').getByTestId('score-loading')).toBeVisible()
    waitAuthor.release()
    await expect(page.getByTestId('score-badge-prompt-only')).toHaveText('92')
    await expect(page.getByTestId('original-review-entry').getByTestId('score-loading')).toBeVisible()
    waitSource.release()
    await expect(page.getByTestId('original-review-entry').getByTestId('score-value')).toHaveText('63')
    await page.getByTestId('prompt-panel-version-tag-v0').click()
    await expect(page.getByTestId('workspace-original-review-entry').getByTestId('score-value')).toHaveText(
      '63',
    )
    await page.getByTestId('prompt-panel-version-tag-v1').click()
    await expect(page.getByTestId('score-badge-prompt-only')).toHaveText('92')
    await page.reload()
    await expect(page.getByTestId('original-review-entry').getByTestId('score-value')).toHaveText('63')
    expect([...calls].sort()).toEqual(['author', 'result', 'source'])
    expect(unexpected).toEqual([])
  } finally {
    waitAuthor.release()
    waitSource.release()
  }
})
