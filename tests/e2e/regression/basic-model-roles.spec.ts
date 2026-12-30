import type { Locator, Page } from '@playwright/test'
import { expect, test } from '../fixtures'
import { selectModelConfiguration } from '../helpers/model-selector'
import { clickOptimizeButton, fillOriginalPrompt, getWorkspace } from '../helpers/optimize'

const model = 'gpt-5.6-terra'
const fixture = 'https://role-fixture.invalid'
const output = 'A synthetic optimized prompt.'
const rating = JSON.stringify({
  score: {
    overall: 80,
    dimensions: ['goalClarity', 'instructionCompleteness', 'structuralExecutability', 'ambiguityControl', 'robustness']
      .map((key) => ({ key, label: key, score: 80 })),
  },
  summary: 'Synthetic score',
  improvements: [],
  patchPlan: [],
})

async function chooseEffort(page: Page, selector: Locator, level: string) {
  await selector.click()
  const menu = page.locator('.text-model-menu:visible')
  await menu.getByTestId('local-reasoning-select').click()
  await menu.locator('.n-base-select-option').getByText(level, { exact: true }).click()
  await expect(menu.getByTestId('local-parameters-reset')).toBeVisible()
  const actions = menu.locator('.local-model-parameters__actions')
  await expect.poll(async () => actions.evaluate((row) => {
    const bounds = row.getBoundingClientRect()
    return [...row.querySelectorAll('.n-button, .n-button__content')].every((item) => {
      const rect = item.getBoundingClientRect()
      return rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1
    }) && row.scrollWidth <= row.clientWidth + 1
  })).toBe(true)
  await selector.click()
  await expect(menu).toBeHidden()
  await expect(selector).toContainText(level)
}

test('Basic routes same-model generation and evaluation with independent efforts', async ({ page }) => {
  const authorCalls: string[] = []
  const reviewed: string[] = []
  const wrong: string[] = []
  await page.route(url => !['localhost', '127.0.0.1'].includes(url.hostname), async (route) => {
    const url = new URL(route.request().url())
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-allow-headers': '*',
    }
    const method = route.request().method()
    if (url.origin !== fixture) {
      wrong.push(url.origin)
      return route.abort('blockedbyclient')
    }
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (method === 'GET' && url.pathname === '/v1/models') {
      return route.fulfill({ headers, json: { object: 'list', data: [{ id: model, object: 'model' }] } })
    }
    const body = route.request().postDataJSON()
    const user = body.messages?.filter((message: { role: string }) => message.role === 'user').at(-1)?.content || ''
    const marker = user.match(/^\s*"workspacePrompt":\s*("(?:\\.|[^"\\])*")\s*,?$/mu)?.[1]
    if (url.pathname !== '/v1/chat/completions' || body.model !== model || !body.stream ||
      body.reasoning_effort !== (marker ? 'xhigh' : 'medium')) wrong.push('Incorrect wire route')
    if (marker) reviewed.push(JSON.parse(marker))
    else authorCalls.push(user)
    const content = marker ? rating : output
    const chunk = { id: 'routing-fixture', model, object: 'chat.completion.chunk', created: 1 }
    const choices = [
      { index: 0, delta: { role: 'assistant', content }, finish_reason: null },
      { index: 0, delta: {}, finish_reason: 'stop' },
    ]
    await route.fulfill({
      headers, contentType: 'text/event-stream',
      body: choices.map(choice => 'data: ' + JSON.stringify({ ...chunk, choices: [choice] }) + '\n\n').join('') + 'data: [DONE]\n\n',
    })
  })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/#/basic/user')
  await expect(getWorkspace(page, 'basic-user')).toBeVisible({ timeout: 30000 })
  await page.evaluate(async ({ model, fixture }) => {
    const workspace = document.querySelector('[data-testid="workspace"]') as any
    const { modelManager } = workspace.__vueParentComponent.provides.services.value
    await modelManager.addModel('test-role-profile', {
      id: 'test-role-profile', name: 'Role fixture', enabled: true, modelId: model, providerId: 'openai',
      connectionConfig: { baseURL: fixture + '/v1', apiKey: 'fixture-no-network' },
    })
  }, { model, fixture })

  const author = page.getByTestId('basic-user-model-select')
  const reviewer = page.getByTestId('basic-user-reviewer-select')
  await selectModelConfiguration(page, author, /Role fixture/)
  await chooseEffort(page, author, 'Средняя')
  await selectModelConfiguration(page, reviewer, /Role fixture/)
  await chooseEffort(page, reviewer, 'Очень высокая')
  await expect(author).toContainText('Средняя')
  await fillOriginalPrompt(page, 'basic-user', 'A synthetic original prompt.')
  await clickOptimizeButton(page, 'basic-user')
  await expect.poll(() => reviewed).toContain(output)
  expect(authorCalls).toHaveLength(1)
  expect(wrong).toEqual([])
})
