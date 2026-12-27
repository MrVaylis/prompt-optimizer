import { test, expect, type Page } from '@playwright/test'
import { clickOptimizeButton, fillOriginalPrompt } from '../helpers/optimize'
import { selectModelConfiguration } from '../helpers/model-selector'

const ids = ['A', 'B', 'C', 'D'] as const
const original = 'Составь задание для наблюдения за звёздами.'
const output = (id: string) => 'Составь краткое учебное задание. Вариант ' + id + '.'
const keys = [
  'goalClarity',
  'instructionCompleteness',
  'structuralExecutability',
  'ambiguityControl',
  'robustness',
]
const origin = 'https://parallel-fixture.invalid'
const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
}
function deferred() {
  let release!: () => void
  const wait = new Promise<void>((r) => {
    release = r
  })
  return { wait, release }
}

async function setup(page: Page, concurrentWorkspace = false) {
  const sourceRequests: string[] = []
  const calls: string[] = [],
    unexpected: string[] = []
  const hold = deferred()
  const workspaceEvaluation = deferred()
  const workspaceOutput = 'Independent workspace candidate with its own assessment.'
  // The only network allowed is the local test application; all other hosts are intercepted.
  await page.route('**/*', async (route) => {
    const req = route.request(),
      url = new URL(req.url())
    if (url.origin === 'http://localhost:' + (process.env.E2E_PORT || '15555')) return route.continue()
    if (['localhost', '127.0.0.1'].includes(url.hostname) && req.method() === 'GET') {
      return route.fulfill({ contentType: 'application/json', headers: cors, body: '{}' })
    }
    if (url.origin !== origin) {
      unexpected.push(req.method() + ' ' + url.origin)
      return route.abort('blockedbyclient')
    }
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    const model = 'fixture-model'
    if (req.method() === 'GET' && url.pathname.endsWith('/models'))
      return route.fulfill({
        headers: cors,
        json: { object: 'list', data: [{ id: model, object: 'model', owned_by: 'fixture' }] },
      })
    if (!url.pathname.endsWith('/chat/completions') || req.method() !== 'POST') {
      unexpected.push(req.method() + ' ' + url.pathname)
      return route.abort()
    }
    const body = req.postDataJSON()
    const user = body.messages.filter((m: { role: string }) => m.role === 'user').at(-1).content as string
    const id = url.pathname.split('/')[1]
    const evalTarget = user.match(/^\s*"workspacePrompt":\s*("(?:\\.|[^"\\])*")\s*,?$/mu)?.[1]
    let response: string
    if (evalTarget) {
      const target = JSON.parse(evalTarget)
      const isOriginal = concurrentWorkspace && target === original
      const isWorkspace = concurrentWorkspace && target === workspaceOutput
      const col = ids.find((c) => target === output(c))
      if ((!isWorkspace && (id !== 'A' || (!isOriginal && !col))) || !body.stream)
        unexpected.push('Wrong evaluation target, judge or streaming mode')
      if (isOriginal) sourceRequests.push(target)
      else calls.push('eval:' + (isWorkspace ? 'workspace' : col))
      if (isWorkspace) await workspaceEvaluation.wait
      const n = isOriginal ? 63 : isWorkspace ? 86 : [68, 91, 80, 74][ids.indexOf(col!)]
      response = JSON.stringify({
        score: { overall: 1, dimensions: keys.map((key) => ({ key, label: key, score: n })) },
        summary: 'Synthetic evaluation',
        improvements: [],
        patchPlan: [],
      })
    } else {
      if (
        !user.includes(original) ||
        !body.messages.some((m: { role: string }) => m.role === 'system') ||
        !body.stream
      ) {
        unexpected.push('Not a streaming optimization against the original')
      }
      if (concurrentWorkspace && !calls.includes('opt:workspace')) {
        calls.push('opt:workspace')
        response = workspaceOutput
      } else {
        calls.push('opt:' + id)
        await hold.wait
        response = output(id)
      }
    }
    const chunk = { id: 'fx', object: 'chat.completion.chunk', created: 1, model }
    const parts = [
      {
        ...chunk,
        choices: [{ index: 0, delta: { role: 'assistant', content: response }, finish_reason: null }],
      },
      { ...chunk, choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] },
    ]
    await route.fulfill({
      contentType: 'text/event-stream',
      headers: cors,
      body: parts.map((item) => 'data: ' + JSON.stringify(item) + '\n\n').join('') + 'data: [DONE]\n\n',
    })
  })
  await page.goto('/#/basic/user')
  await expect(page.getByTestId('parallel-professional-open')).toBeVisible({ timeout: 30000 })
  await page.evaluate(
    async ({ ids, origin }) => {
      const { modelManager } = (document.querySelector('[data-testid="workspace"]') as any)
        .__vueParentComponent.provides.services.value
      for (const id of ids)
        await modelManager.addModel('parallel-' + id, {
          id: 'parallel-' + id,
          name: 'Parallel ' + id,
          enabled: true,
          providerId: 'openai',
          modelId: 'fixture-model',
          connectionConfig: { baseURL: origin + '/' + id + '/v1', apiKey: 'fixture-no-network' },
        })
    },
    { ids, origin },
  )
  await selectModelConfiguration(page, page.getByTestId('basic-user-model-select'), /Parallel A/)
  await fillOriginalPrompt(page, 'basic-user', original)
  await page.getByTestId('parallel-professional-open').click()
  for (const id of ids.slice(1))
    await selectModelConfiguration(
      page,
      page.getByTestId('parallel-model-' + id),
      new RegExp('Parallel ' + id),
    )
  await expect(page.getByTestId('parallel-professional-judge')).toContainText('Parallel A')
  expect(calls).toEqual([])
  return { calls, sourceRequests, unexpected, hold, workspaceEvaluation }
}

// Match the workspace admission hook actually consulted by PWA and session restore.
const workspaceBusy = (page: Page) =>
  page.evaluate(() => {
    const instance = (document.querySelector('[data-testid="workspace"][data-mode="basic-user"]') as any)
      .__vueParentComponent
    if (typeof instance.exposed?.isUpdateBusy !== 'function') throw new Error('Workspace busy hook missing')
    return instance.exposed.isUpdateBusy()
  })

test('Parallel Professional: gated independent requests, exact weighted winner, durable siblings and no paid action on reload', async ({
  page,
}) => {
  test.setTimeout(80000)
  const { calls, unexpected, hold } = await setup(page)
  expect(await workspaceBusy(page)).toBe(false)
  try {
    await page.getByTestId('parallel-professional-run').click()
    await expect.poll(() => [...calls].sort()).toEqual(ids.map((id) => 'opt:' + id))
    expect(await workspaceBusy(page)).toBe(true)
    for (const id of ids) {
      const column = page.getByTestId('parallel-column-' + id)
      const geometry = await column.evaluate((element) => {
        const card = element.getBoundingClientRect()
        const title = element.querySelector('h3')!.getBoundingClientRect()
        const cancel = element.querySelector('.parallel-column-cancel')!.getBoundingClientRect()
        return {
          aligned: Math.abs((title.top + title.bottom) / 2 - (cancel.top + cancel.bottom) / 2) <= 2,
          symmetrical: Math.abs(title.left - card.left - (card.right - cancel.right)) <= 2,
        }
      })
      expect(geometry).toEqual({ aligned: true, symmetrical: true })
    }
  } finally {
    hold.release()
  }
  const best = page.getByTestId('parallel-professional-best')
  await expect(best).toContainText('B · 91')
  await expect(best).toBeEnabled()
  for (const [i, id] of ids.entries()) {
    const score = page.getByTestId('parallel-score-' + id)
    await expect(score).toHaveText(String([68, 91, 80, 74][i]))
    const scoreBounds = await score.evaluate((element) => {
      const box = element.getBoundingClientRect()
      const header = element.parentElement!.getBoundingClientRect()
      return Math.abs((box.left + box.right) / 2 - (header.left + header.right) / 2)
    })
    expect(scoreBounds).toBeLessThan(2)
    const details = page.getByTestId('parallel-details-' + id)
    const detailBounds = await details.evaluate((element) => {
      const box = element.getBoundingClientRect()
      const row = element.parentElement!.getBoundingClientRect()
      return Math.abs((box.left + box.right) / 2 - (row.left + row.right) / 2)
    })
    expect(detailBounds).toBeLessThan(2)
  }
  await page.getByTestId('parallel-details-B').click()
  await expect(page.getByTestId('parallel-column-B')).toContainText('Synthetic evaluation')
  await page.getByTestId('parallel-details-B').click()
  await expect(page.getByTestId('parallel-column-B')).not.toContainText('Synthetic evaluation')

  expect(await workspaceBusy(page)).toBe(false)
  for (const id of ids) await expect(page.getByTestId('parallel-text-' + id)).toHaveText(output(id))
  expect([...calls].sort()).toEqual([
    'eval:A',
    'eval:B',
    'eval:C',
    'eval:D',
    'opt:A',
    'opt:B',
    'opt:C',
    'opt:D',
  ])
  await best.click()
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (document.querySelector('#app') as any).__vue_app__.config.globalProperties.$pinia._s.get(
            'basicUserSession',
          ).optimizedPrompt,
      ),
    )
    .toBe(output('B'))
  const history = await page.evaluate(async () => {
    const { historyManager } = (document.querySelector('[data-testid="workspace"]') as any)
      .__vueParentComponent.provides.services.value
    const [chain] = await historyManager.getAllChains()
    return chain.versions.map((r: any) => ({
      col: r.metadata.parallelProfessional.column,
      id: r.id,
      previousId: r.previousId,
      overall: r.metadata.assessments['prompt-only'].result.score.overall,
      origin: r.originalPrompt,
    }))
  })
  expect(history.map((r: any) => r.col)).toEqual(ids)
  expect(history.slice(1).every((r: any) => r.previousId === history[0].id)).toBe(true)
  expect(history.map((r: any) => r.overall)).toEqual([68, 91, 80, 74])
  expect(history.every((r: any) => r.origin === original)).toBe(true)
  await page.reload()
  // Session autosave and the separate panel preferences have independent lifecycles.
  await fillOriginalPrompt(page, 'basic-user', original)
  await page.getByTestId('parallel-professional-open').click()
  await expect(best).toContainText('B · 91')
  await expect(page.getByTestId('parallel-model-C')).toContainText('Parallel C')
  expect(calls).toHaveLength(8)
  expect(unexpected).toEqual([])
})

test('Parallel Professional: individual and batch cancellation discard late replies without evaluations', async ({
  page,
}) => {
  test.setTimeout(80000)
  const { calls, unexpected, hold } = await setup(page)
  try {
    await page.getByTestId('parallel-professional-run').click()
    await expect.poll(() => calls.length).toBe(4)
    expect(await workspaceBusy(page)).toBe(true)
    await page.getByTestId('parallel-cancel-B').click()
    await expect(page.getByTestId('parallel-status-B')).toContainText('Отменено')
    await expect(page.getByTestId('parallel-status-A')).toContainText('Оптимизация')
    await page.getByTestId('parallel-professional-cancel').click()
  } finally {
    hold.release()
  }
  for (const id of ids) await expect(page.getByTestId('parallel-status-' + id)).toContainText('Отменено')
  await expect(page.getByTestId('parallel-professional-run')).toBeEnabled()
  expect(await workspaceBusy(page)).toBe(false)
  await expect(page.getByTestId('parallel-professional-best')).toHaveCount(0)
  expect(calls).toHaveLength(4)
  expect(unexpected).toEqual([])
})

test('four independent optimizations run while the workspace assessment is pending; only applying the winner waits', async ({ page }) => {
  test.setTimeout(80000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  const { calls, sourceRequests, unexpected, hold, workspaceEvaluation } = await setup(page, true)
  try {
    await page.keyboard.press('Escape')
    await clickOptimizeButton(page, 'basic-user')
    await expect.poll(() => calls).toEqual(['opt:workspace', 'eval:workspace'])
    const badge = page.getByTestId('score-badge-prompt-only')
    await expect(badge.getByTestId('score-loading')).toBeVisible()
    await badge.click()
    const drawer = page.getByTestId('evaluation-panel-drawer')
    await expect(drawer.locator('.evaluation-loading')).toBeVisible()
    await page.getByTestId('parallel-professional-open').click()
    await expect(page.getByTestId('parallel-professional-run')).toBeEnabled()
    await page.getByTestId('parallel-professional-run').click()
    await expect.poll(() => calls.filter((entry) => entry !== 'opt:workspace' && entry.startsWith('opt:')).sort())
      .toEqual(ids.map((id) => 'opt:' + id))
    hold.release()
    const best = page.getByTestId('parallel-professional-best')
    await expect(best).toContainText('91')
    await expect(best).toBeDisabled()
    await expect(badge.getByTestId('score-loading')).toBeVisible()
    workspaceEvaluation.release()
    await expect(best).toBeEnabled()
    await expect(badge.getByTestId('score-value')).toHaveText('86')
    expect(await workspaceBusy(page)).toBe(false)
    await best.click()
    await expect(badge.getByTestId('score-value')).toHaveText('91')
    expect(calls).toHaveLength(10)
    expect(sourceRequests).toEqual([original])
    expect(unexpected).toEqual([])
  } finally {
    hold.release()
    workspaceEvaluation.release()
  }
})
