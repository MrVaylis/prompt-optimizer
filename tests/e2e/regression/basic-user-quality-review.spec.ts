import type { Page, Route } from '@playwright/test'
import { test, expect } from '../fixtures'
import { addTextConnectionFixture } from '../helpers/text-connection-fixture'
import { selectModelConfiguration } from '../helpers/model-selector'
import { fillOriginalPrompt, clickOptimizeButton, getWorkspace } from '../helpers/optimize'

const mode = 'basic-user' as const
const fixtureOrigin = 'https://model-fixture.invalid'
const apiPath = '/v1/chat/completions'
const professional = 'Профессиональная оптимизация'
const professional90 = 'Профессиональная 90+ бальная оптимизация'
const autoPreference = 'app:settings:ui:auto-analyze-optimized-prompt'
const dimensions = ['goalClarity', 'instructionCompleteness', 'structuralExecutability', 'ambiguityControl', 'robustness'] as const
const syntheticUsage = { prompt_tokens: 40, completion_tokens: 30, total_tokens: 70 }

type Patch = { op: 'replace'; oldText: string; newText: string; instruction: string }
type Reply = { stage: 'optimize' | 'evaluate'; evidence: string; response: string; evaluationTarget?: string; protectedReference?: { marker: string; content: string }; gate?: Promise<void> }

const patch = (oldText: string, newText: string): Patch => ({ op: 'replace', oldText, newText, instruction: 'Точечная правка тестового промпта' })
const assessment = (values: [number, number, number, number, number], overall: number, patchPlan: Patch[] = []) => JSON.stringify({
  score: { overall, dimensions: dimensions.map((key, index) => ({ key, label: key, score: values[index] })) },
  summary: 'Синтетическая оценка только для проверки',
  improvements: [],
  patchPlan,
})

function deferred() {
  let release!: () => void
  const promise = new Promise<void>(resolve => { release = resolve })
  return { promise, release }
}

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': '*',
}

const chatReply = (content: string, id: number, stream: boolean) => {
  const identity = { id: 'fixture-' + id, model: 'fixture-model', created: 1 }
  if (!stream) return JSON.stringify({
    ...identity, object: 'chat.completion', usage: syntheticUsage,
    choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }],
  })
  const chunk = { ...identity, object: 'chat.completion.chunk' }
  return [
    { ...chunk, choices: [{ index: 0, delta: { role: 'assistant', content }, finish_reason: null }] },
    { ...chunk, choices: [{ index: 0, delta: {}, finish_reason: 'stop' }], usage: syntheticUsage },
  ].map(item => 'data: ' + JSON.stringify(item) + '\n\n').join('') + 'data: [DONE]\n\n'
}

/**
 * Exercise the real model manager, PromptService, LLM adapter, SDK, evaluation
 * parser, weighted scorer and workspace. Only the exact synthetic HTTP provider
 * is substituted. Never record/modify a real-provider VCR cassette or use a key.
 */
async function installFixture(page: Page, plan: Reply[]) {
  const requests: Reply['stage'][] = []
  const problems: string[] = []
  const aborted: number[] = []
  const ids = new Map<import('@playwright/test').Request, number>()
  page.on('requestfailed', request => {
    const id = ids.get(request)
    if (id !== undefined) aborted.push(id)
  })
  // No network access except the local test site and the built-in, already
  // stubbed local discovery probes from ../fixtures. Fail unexpected providers.
  const allowedLocal = new Set([
    'http://localhost:11434/', 'http://127.0.0.1:3425/api/hello',
    'http://127.0.0.1:8317/', 'http://127.0.0.1:4000/health/liveliness',
    'http://127.0.0.1:9931/health', 'http://127.0.0.1:8080/health',
  ])
  const port = process.env.E2E_PORT || '15555'
  await page.route(url => {
    if (!['http:', 'https:'].includes(url.protocol)) return false
    return url.origin !== fixtureOrigin
      && url.origin !== `http://localhost:${port}`
      && url.origin !== `http://127.0.0.1:${port}`
      && !allowedLocal.has(url.href)
  }, async route => {
    problems.push('Unexpected external request: ' + new URL(route.request().url()).origin)
    await route.abort('blockedbyclient')
  })

  async function handleRoute(route: Route) {
    const request = route.request()
    const url = new URL(request.url())
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: cors })
      return
    }
    if (request.method() === 'GET' && url.pathname === '/v1/models') {
      await route.fulfill({ headers: cors, contentType: 'application/json', body: JSON.stringify({
        object: 'list', data: [{ id: 'fixture-model', object: 'model', owned_by: 'fixture', created: 1 }],
      }) })
      return
    }
    const index = requests.length
    const reply = plan[index]
    if (url.pathname !== apiPath || request.method() !== 'POST' || !reply) {
      problems.push('Unexpected fixture request: ' + request.method() + ' ' + url.pathname)
      await route.abort('blockedbyclient')
      return
    }
    const json = request.postDataJSON() as { model?: string; stream?: boolean; messages?: { role: string; content: string }[] }
    const body = (json.messages || []).map(message => message.content).join('\n')
    const includes = (value: string) => body.includes(value) || body.includes(JSON.stringify(value).slice(1, -1))
    if (json.model !== 'fixture-model' || json.stream !== true || !json.messages?.some(m => m.role === 'system') || !json.messages?.some(m => m.role === 'user')) {
      problems.push('Invalid request model, streaming mode or message roles at index ' + index)
    }
    if (!includes(reply.evidence)) problems.push('Incorrect ' + reply.stage + ' evidence at index ' + index)
    if (reply.evaluationTarget !== undefined) {
      const user = (json.messages || []).filter(message => message.role === 'user').at(-1)?.content || ''
      const target = user.match(/^\s*"workspacePrompt":\s*("(?:\\.|[^"\\])*")\s*,?$/mu)?.[1]
      if (!target || JSON.parse(target) !== reply.evaluationTarget) {
        problems.push('Evaluation workspacePrompt was not the exact new optimized output at index ' + index)
      }
    }
    if (reply.protectedReference) {
      const user = (json.messages || []).filter(message => message.role === 'user').at(-1)?.content || ''
      const reference = JSON.stringify([reply.protectedReference])
      const editable = user.slice(0, user.lastIndexOf(reference))
      if (!user.endsWith(reference) || !editable.includes('только справочные данные')
          || !editable.includes(reply.protectedReference.marker)
          || editable.includes(reply.protectedReference.content)
          || editable.includes(JSON.stringify(reply.protectedReference.content).slice(1, -1))) {
        problems.push('Protected report is not represented as a marker and exact reference-only JSON at index ' + index)
      }
    }
    requests.push(reply.stage)
    ids.set(request, index)
    if (reply.gate) await reply.gate
    try {
      await route.fulfill({
        headers: cors,
        contentType: json.stream ? 'text/event-stream; charset=utf-8' : 'application/json',
        body: chatReply(reply.response, index, !!json.stream),
      })
    } catch (error) {
      // Only a previously observed cancelled request may disappear while its
      // fixture response is intentionally held by the test.
      if (!aborted.includes(index)) problems.push('Fixture response failed: ' + String(error))
    }
  }
  await page.route(fixtureOrigin + '/**', handleRoute)
  return {
    requests,
    aborted,
    assertComplete() {
      expect(problems).toEqual([])
      expect(requests).toEqual(plan.map(reply => reply.stage))
    },
  }
}

async function prepare(page: Page) {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/#/basic/user')
  await expect(getWorkspace(page, mode)).toBeVisible({ timeout: 30000 })
  await addTextConnectionFixture(page)
  await selectModelConfiguration(page, page.getByTestId('basic-user-model-select'), /Test connection/)
}

async function selectTemplate(page: Page, label: string) {
  const select = getWorkspace(page, mode).locator('.optimization-controls__field').nth(1).locator('.n-select')
  await select.click()
  await page.locator('.n-base-select-menu:visible').getByText(label, { exact: true }).click()
  await expect(select).toContainText(label)
}

async function optimize(page: Page, text: string) {
  await fillOriginalPrompt(page, mode, text)
  await clickOptimizeButton(page, mode)
}

async function expectOutput(page: Page, value: string) {
  const output = page.getByTestId('basic-user-output')
  await output.getByTestId('basic-user-output-view-source').click()
  await expect(output.locator('textarea:visible')).toHaveValue(value.replace(/\r\n?/g, '\n'), { timeout: 15000 })
  await expect.poll(() => page.evaluate(() => {
    const app = (document.querySelector('#app') as any).__vue_app__
    return app.config.globalProperties.$pinia._s.get('basicUserSession').optimizedPrompt
  })).toBe(value)
}

async function chooseBudget(page: Page, count: number) {
  const select = page.getByTestId('basic-user-quality-budget')
  await select.click()
  await page.locator('.n-base-select-menu:visible').getByText(String(count), { exact: true }).click()
  await expect(select).toContainText(String(count))
}

test.describe('Basic User professional quality review with an isolated synthetic provider', () => {
  test.describe.configure({ timeout: 90000 })

  test('uses the five weighted dimensions, patches once, preserves the report, and stops above 90', async ({ page }) => {
    const report = '## Отчёт\nПроверено: пять макетов.'
    const original = 'Сделай описание выставки {{theme}}.\n\n' + report
    const before = 'Составь короткую заметку о выставке {{theme}}.\n\n' + report
    const after = before.replace('короткую заметку', 'заметку из трёх предложений')
    const fixture = await installFixture(page, [
      { stage: 'optimize', evidence: '⟦PO_KEEP_0_1⟧', protectedReference: { marker: '⟦PO_KEEP_0_1⟧', content: report }, response: 'Составь короткую заметку о выставке {{theme}}.\n\n⟦PO_KEEP_0_1⟧' },
      { stage: 'evaluate', evidence: before, response: assessment([78, 81, 82, 85, 85], 99, [
        patch('Проверено: пять макетов.', 'Проверено: один макет.'),
        patch('короткую заметку', 'заметку из трёх предложений'),
      ]) },
      { stage: 'evaluate', evidence: after, response: assessment([96, 94, 92, 88, 86], 12) },
    ])
    await prepare(page)
    await selectTemplate(page, professional90)
    await expect(page.getByTestId('basic-user-quality-budget')).toContainText('5')
    await optimize(page, original)
    const review = page.getByTestId('basic-user-quality-review')
    await expect(review).toContainText('Цель достигнута: 92/100', { timeout: 25000 })
    await expect(review).toContainText('оценок 2/5, исправлений 1')
    await expect(page.getByTestId('basic-user-cancel-review')).toHaveCount(0)
    await expectOutput(page, after)
    await expect(page.getByTestId('basic-user-input').locator('textarea')).toHaveValue(original)
    fixture.assertComplete()
  })

  test('honors an explicit three-evaluation budget and never applies an unscored final patch', async ({ page }) => {
    const original = 'Опиши учебную тренировку.'
    const before = 'Напиши текст.'
    const revised = 'Напиши текст из двух частей.'
    const final = 'Напиши текст из двух частей, с примером.'
    const scores: [number, number, number, number, number] = [80, 80, 80, 80, 80]
    const fixture = await installFixture(page, [
      { stage: 'optimize', evidence: original, response: before },
      { stage: 'evaluate', evidence: before, response: assessment(scores, 99, [patch(before, revised)]) },
      { stage: 'evaluate', evidence: revised, response: assessment(scores, 99, [patch(revised, final)]) },
      { stage: 'evaluate', evidence: final, response: assessment(scores, 99, [patch(final, 'Напиши текст с двумя примерами.')]) },
    ])
    await prepare(page)
    await selectTemplate(page, professional90)
    await chooseBudget(page, 8)
    await chooseBudget(page, 3)
    await optimize(page, original)
    await expect(page.getByTestId('basic-user-quality-review')).toContainText('80/100 · лимит 3 оценок исчерпан', { timeout: 25000 })
    await expectOutput(page, final)
    await expect(page.getByTestId('basic-user-cancel-review')).toHaveCount(0)
    fixture.assertComplete()
  })

  test('ordinary Professional with fresh default auto-analysis evaluates the exact new output only once', async ({ page }) => {
    const original = 'Опиши новый школьный плакат.'
    const output = 'Составь краткое описание школьного плаката.\n- Укажи тему и две детали.'
    const fixture = await installFixture(page, [
      { stage: 'optimize', evidence: original, response: output },
      { stage: 'evaluate', evidence: output, evaluationTarget: output, response: assessment([90, 88, 84, 80, 82], 5) },
    ])
    await prepare(page)
    await page.getByTestId('header-tools-menu-trigger').click()
    await expect(page.getByTestId('auto-analyze-setting')).toHaveAttribute('aria-checked', 'true')
    await page.getByTestId('header-tools-menu-trigger').click()
    await selectTemplate(page, professional)
    // Seed a prior result, so evaluating either the original or stale optimized
    // version instead of the completed rewrite would fail the wire assertion.
    await page.evaluate(() => {
      const session = (document.querySelector('#app') as any).__vue_app__.config.globalProperties.$pinia._s.get('basicUserSession')
      session.updatePrompt('Опиши старый учебный макет.')
      session.updateOptimizedResult({ optimizedPrompt: 'Предыдущий результат обработки.', reasoning: '', chainId: '', versionId: '' })
    })
    await optimize(page, original)
    const badge = getWorkspace(page, mode).getByTestId('score-badge-prompt-only')
    await expect(badge.getByTestId('score-value')).toHaveText('86', { timeout: 25000 })
    await expect(badge).not.toHaveClass(/evaluation-score-badge-btn--stale/)
    await expect(page.getByTestId('basic-user-quality-review')).toHaveCount(0)
    await expectOutput(page, output)
    fixture.assertComplete()
  })

  test('persists opt-out through the real settings control and reload; ordinary optimization sends no evaluation', async ({ page }) => {
    const original = 'Опиши выставочный стенд.'
    const output = 'Составь короткое описание выставочного стенда.'
    const fixture = await installFixture(page, [{ stage: 'optimize', evidence: original, response: output }])
    await prepare(page)
    await page.getByTestId('header-tools-menu-trigger').click()
    const setting = page.getByTestId('auto-analyze-setting')
    await expect(setting).toHaveAttribute('aria-checked', 'true')
    await setting.click()
    await expect(setting).toHaveAttribute('aria-checked', 'false')
    await expect.poll(() => page.evaluate(async key => {
      const root = document.querySelector('[data-testid="workspace"]') as any
      return root.__vueParentComponent.provides.services.value.preferenceService.get(key, null)
    }, autoPreference)).toBe('false')
    await page.reload()
    await expect(getWorkspace(page, mode)).toBeVisible({ timeout: 30000 })
    await page.getByTestId('header-tools-menu-trigger').click()
    await expect(setting).toHaveAttribute('aria-checked', 'false')
    await page.getByTestId('header-tools-menu-trigger').click()
    await selectModelConfiguration(page, page.getByTestId('basic-user-model-select'), /Test connection/)
    await selectTemplate(page, professional)
    await optimize(page, original)
    await expectOutput(page, output)
    await expect(page.getByTestId('basic-user-quality-review')).toHaveCount(0)
    fixture.assertComplete()
  })

  for (const trigger of ['cancel-button', 'changed-input'] as const) {
    test(`stops a delayed review after ${trigger}; a new request cannot inherit the stale patch`, async ({ page }) => {
      const original = 'Опиши старый учебный макет.'
      const before = 'Составь описание старого макета.'
      const newInput = 'Опиши новый учебный постер.'
      const newOutput = 'Составь описание нового плаката.'
      const delayed = deferred()
      const fixture = await installFixture(page, [
        { stage: 'optimize', evidence: original, response: before },
        { stage: 'evaluate', evidence: before, response: assessment([80, 80, 80, 80, 80], 99, [patch(before, 'Не применять устаревшую правку.')]), gate: delayed.promise },
        { stage: 'optimize', evidence: newInput, response: newOutput },
        { stage: 'evaluate', evidence: newOutput, response: assessment([95, 95, 95, 95, 95], 1) },
      ])
      try {
        await prepare(page)
        await selectTemplate(page, professional90)
        await optimize(page, original)
        await expect.poll(() => fixture.requests).toEqual(['optimize', 'evaluate'])
        if (trigger === 'cancel-button') {
          await page.getByTestId('basic-user-cancel-review').click()
        } else {
          // The source is intentionally disabled during a review, but other
          // workspace actions may restore/update the same real session.
          await page.evaluate(input => {
            const app = (document.querySelector('#app') as any).__vue_app__
            app.config.globalProperties.$pinia._s.get('basicUserSession').updatePrompt(input)
          }, newInput)
        }
        await expect(page.getByTestId('basic-user-cancel-review')).toHaveCount(0)
        await expect.poll(() => fixture.aborted).toContain(1)
        await expectOutput(page, before)
        await optimize(page, newInput)
        await expect(page.getByTestId('basic-user-quality-review')).toContainText('Цель достигнута: 95/100', { timeout: 25000 })
        delayed.release()
        await expectOutput(page, newOutput)
        await expect(page.getByTestId('basic-user-quality-review')).toContainText('оценок 1/5, исправлений 0')
        fixture.assertComplete()
      } finally {
        delayed.release()
      }
    })
  }
})
