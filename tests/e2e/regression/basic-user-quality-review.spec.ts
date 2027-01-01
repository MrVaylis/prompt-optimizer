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
const dimensions = [
  'goalClarity',
  'instructionCompleteness',
  'structuralExecutability',
  'ambiguityControl',
  'robustness',
] as const
const syntheticUsage = { prompt_tokens: 40, completion_tokens: 30, total_tokens: 70 }

type Patch = { op: 'replace'; oldText: string; newText: string; instruction: string; occurrence?: number }
type Reply = {
  stage: 'optimize' | 'evaluate'
  evidence: string
  response: string
  evaluationTarget?: string
  protectedReference?: { marker: string; content: string }
  gate?: Promise<void>
  fail?: boolean
}

const patch = (oldText: string, newText: string): Patch => ({
  op: 'replace',
  oldText,
  newText,
  instruction: 'Точечная правка тестового промпта',
})
const assessment = (
  values: [number, number, number, number, number],
  overall: number,
  patchPlan: Patch[] = [],
  improvements: string[] = [],
) =>
  JSON.stringify({
    score: {
      overall,
      dimensions: dimensions.map((key, index) => ({ key, label: key, score: values[index] })),
    },
    summary: 'Синтетическая оценка только для проверки',
    improvements,
    patchPlan,
  })

function deferred() {
  let release!: () => void
  const promise = new Promise<void>((resolve) => {
    release = resolve
  })
  return { promise, release }
}

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': '*',
}

const chatReply = (content: string, id: number, stream: boolean) => {
  const identity = { id: 'fixture-' + id, model: 'fixture-model', created: 1 }
  if (!stream)
    return JSON.stringify({
      ...identity,
      object: 'chat.completion',
      usage: syntheticUsage,
      choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }],
    })
  const chunk = { ...identity, object: 'chat.completion.chunk' }
  return (
    [
      { ...chunk, choices: [{ index: 0, delta: { role: 'assistant', content }, finish_reason: null }] },
      { ...chunk, choices: [{ index: 0, delta: {}, finish_reason: 'stop' }], usage: syntheticUsage },
    ]
      .map((item) => 'data: ' + JSON.stringify(item) + '\n\n')
      .join('') + 'data: [DONE]\n\n'
  )
}

/**
 * Exercise the real model manager, PromptService, LLM adapter, SDK, evaluation
 * parser, weighted scorer and workspace. Only the exact synthetic HTTP provider
 * is substituted. Never record/modify a real-provider VCR cassette or use a key.
 */
const sourceSubmissions = new WeakMap<Page, string[]>()

async function installFixture(page: Page, plan: Reply[]) {
  const submitted: string[] = []
  const sourceRequests: string[] = []
  sourceSubmissions.set(page, submitted)
  const requests: Reply['stage'][] = []
  const problems: string[] = []
  const aborted: number[] = []
  const ids = new Map<import('@playwright/test').Request, number>()
  page.on('requestfailed', (request) => {
    const id = ids.get(request)
    if (id !== undefined) aborted.push(id)
  })
  // No network access except the local test site and the built-in, already
  // stubbed local discovery probes from ../fixtures. Fail unexpected providers.
  const allowedLocal = new Set([
    'http://localhost:11434/',
    'http://127.0.0.1:3425/api/hello',
    'http://127.0.0.1:8317/',
    'http://127.0.0.1:4000/health/liveliness',
    'http://127.0.0.1:9931/health',
    'http://127.0.0.1:8080/health',
  ])
  const port = process.env.E2E_PORT || '15555'
  await page.route(
    (url) => {
      if (!['http:', 'https:'].includes(url.protocol)) return false
      return (
        url.origin !== fixtureOrigin &&
        url.origin !== `http://localhost:${port}` &&
        url.origin !== `http://127.0.0.1:${port}` &&
        !allowedLocal.has(url.href)
      )
    },
    async (route) => {
      problems.push('Unexpected external request: ' + new URL(route.request().url()).origin)
      await route.abort('blockedbyclient')
    },
  )

  async function handleRoute(route: Route) {
    const request = route.request()
    const url = new URL(request.url())
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: cors })
      return
    }
    if (request.method() === 'GET' && url.pathname === '/v1/models') {
      await route.fulfill({
        headers: cors,
        contentType: 'application/json',
        body: JSON.stringify({
          object: 'list',
          data: [{ id: 'fixture-model', object: 'model', owned_by: 'fixture', created: 1 }],
        }),
      })
      return
    }
    const index = requests.length
    const reply = plan[index]
    if (url.pathname !== apiPath || request.method() !== 'POST') {
      problems.push('Unexpected fixture request: ' + request.method() + ' ' + url.pathname)
      await route.abort('blockedbyclient')
      return
    }
    const json = request.postDataJSON() as {
      model?: string
      stream?: boolean
      messages?: { role: string; content: string }[]
    }
    const body = (json.messages || []).map((message) => message.content).join('\n')
    const includes = (value: string) =>
      body.includes(value) || body.includes(JSON.stringify(value).slice(1, -1))
    if (
      json.model !== 'fixture-model' ||
      json.stream !== true ||
      !json.messages?.some((m) => m.role === 'system') ||
      !json.messages?.some((m) => m.role === 'user')
    ) {
      problems.push('Invalid request model, streaming mode or message roles at index ' + index)
    }
    // V0 scores have a distinct request lane, even when optimized-output review is disabled.
    const lastUser = (json.messages || []).filter(m => m.role === 'user').at(-1)?.content || ''
    const marker = lastUser.match(/^\s*"workspacePrompt":\s*("(?:\\.|[^"\\])*")\s*,?$/mu)?.[1]
    const source = marker ? JSON.parse(marker) : undefined
    if (submitted.includes(source)) {
      sourceRequests.push(source)
      await route.fulfill({
        headers: cors,
        contentType: 'text/event-stream; charset=utf-8',
        body: chatReply(assessment([63, 63, 63, 63, 63], 63), 1000 + sourceRequests.length, true),
      })
      return
    }
    if (!reply) {
      problems.push('Unexpected request beyond the planned optimizer/output lane')
      return route.abort('blockedbyclient')
    }
    if (!includes(reply.evidence)) problems.push('Incorrect ' + reply.stage + ' evidence at index ' + index)
    if (reply.evaluationTarget !== undefined) {
      const user = (json.messages || []).filter((message) => message.role === 'user').at(-1)?.content || ''
      const target = user.match(/^\s*"workspacePrompt":\s*("(?:\\.|[^"\\])*")\s*,?$/mu)?.[1]
      if (!target || JSON.parse(target) !== reply.evaluationTarget) {
        problems.push('Evaluation workspacePrompt was not the exact new optimized output at index ' + index)
      }
    }
    if (reply.protectedReference) {
      const user = (json.messages || []).filter((message) => message.role === 'user').at(-1)?.content || ''
      const reference = JSON.stringify([reply.protectedReference])
      const editable = user.slice(0, user.lastIndexOf(reference))
      if (
        !user.endsWith(reference) ||
        !editable.includes('только справочные данные') ||
        !editable.includes(reply.protectedReference.marker) ||
        editable.includes(reply.protectedReference.content) ||
        editable.includes(JSON.stringify(reply.protectedReference.content).slice(1, -1))
      ) {
        problems.push(
          'Protected report is not represented as a marker and exact reference-only JSON at index ' + index,
        )
      }
    }
    requests.push(reply.stage)
    ids.set(request, index)
    if (reply.gate) await reply.gate
    try {
      if (reply.fail) {
        await route.fulfill({
          status: 400,
          headers: cors,
          contentType: 'application/json',
          body: JSON.stringify({
            error: { message: 'PO_SYNTHETIC_OPTIMIZE_FAILURE', type: 'invalid_request_error' },
          }),
        })
        return
      }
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
    sourceRequests,
    aborted,
    assertComplete() {
      expect(problems).toEqual([])
      expect(requests).toEqual(plan.map((reply) => reply.stage))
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
  sourceSubmissions.get(page)?.push(text)
  await clickOptimizeButton(page, mode)
}

async function expectOutput(page: Page, value: string) {
  const output = page.getByTestId('basic-user-output')
  // Wait for the terminal committed workspace text before selecting an editor
  // view; mounting a newly completed version intentionally resets its view.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const app = (document.querySelector('#app') as any).__vue_app__
        return app?.config?.globalProperties?.$pinia?._s.get('basicUserSession')?.optimizedPrompt ?? null
      }),
    )
    .toBe(value)
  await expect(page.getByTestId('basic-user-cancel-review')).toHaveCount(0)
  await output.getByTestId('basic-user-output-view-source').click()
  await expect(output.locator('textarea:visible')).toHaveValue(value.replace(/\r\n?/g, '\n'), {
    timeout: 15000,
  })
}

async function chooseBudget(page: Page, count: number) {
  const select = page.getByTestId('basic-user-quality-budget')
  await select.click()
  await page.locator('.n-base-select-menu:visible').getByText(String(count), { exact: true }).click()
  await expect(select).toContainText(String(count))
}

test.describe('Basic User professional quality review with an isolated synthetic provider', () => {
  test.describe.configure({ timeout: 90000 })

  test('keeps hover score values inside the card and the select trigger neutral', async ({ page }) => {
    const original = 'Prepare a brief note.'
    const output = 'Prepare a clear note with one example.'
    const fixture = await installFixture(page, [
      { stage: 'optimize', evidence: original, response: output },
      {
        stage: 'evaluate',
        evidence: output,
        evaluationTarget: output,
        response: assessment([88, 82, 86, 73, 78], 83, [
          patch(output, 'Prepare a concise note with one detailed example.'),
        ]),
      },
    ])
    await prepare(page)
    const template = getWorkspace(page, mode).locator('.optimization-controls__field').nth(1).locator('.n-select')
    const selection = template.locator('.n-base-selection')
    await selection.click()
    await expect(page.locator('.swc-select-menu:visible')).toBeVisible()
    const readActiveBorder = () => selection.locator('.n-base-selection__state-border').evaluate((element) => {
      const style = getComputedStyle(element)
      const triggerStyle = getComputedStyle(element.parentElement!)
      const probe = document.createElement('span')
      probe.style.color = triggerStyle.getPropertyValue('--ui-border-strong')
      element.parentElement!.appendChild(probe)
      const expected = getComputedStyle(probe).color
      probe.remove()
      return { shadow: style.boxShadow, color: style.borderTopColor, expected }
    })
    await expect.poll(async () => {
      const border = await readActiveBorder()
      return border.shadow === 'none' && border.color === border.expected
    }).toBe(true)
    await page.keyboard.press('Escape')
    await selectTemplate(page, professional)
    await optimize(page, original)
    const badge = getWorkspace(page, mode).getByTestId('score-badge-prompt-only')
    await expect(badge.getByTestId('score-value')).toHaveText('83', { timeout: 25000 })
    await badge.hover()
    const card = page.locator('.evaluation-hover-card')
    await expect(card).toBeVisible()
    await expect(card.locator('.overall-value')).toHaveText('83%')
    for (const width of [1440, 1200, 1024]) {
      await page.setViewportSize({ width, height: 900 })
      await expect(badge).toBeVisible()
      await badge.hover({ timeout: 5000 })
      await expect(card).toBeVisible()
      const geometry = await card.evaluate((element) => {
        const scroll = element.querySelector<HTMLElement>('.hover-card-scroll')!
        const cardRect = element.getBoundingClientRect()
        const scrollRect = scroll.getBoundingClientRect()
        const scrollRight = scrollRect.left + scroll.clientWidth
        const scoreBounds = [...scroll.querySelectorAll<HTMLElement>('.dimension-score')].map((score) =>
          score.getBoundingClientRect(),
        )
        const circle = scroll.querySelector<HTMLElement>('.overall-progress')!.getBoundingClientRect()
        const value = scroll.querySelector<HTMLElement>('.overall-value')!.getBoundingClientRect()
        return {
          count: scoreBounds.length,
          minVerticalGap: Math.min(...scoreBounds.slice(1).map((score, i) => score.top - scoreBounds[i].bottom)),
          fits: scoreBounds.every((score) => score.right <= scrollRight - 3 && score.left >= scrollRect.left),
          noHorizontalOverflow: scroll.scrollWidth <= scroll.clientWidth + 1,
          valueFitsCircle: value.left >= circle.left + 4 && value.right <= circle.right - 4,
          cardFitsViewport: cardRect.left >= 0 && cardRect.right <= innerWidth,
        }
      })
      expect(geometry).toMatchObject({ count: 5, fits: true, noHorizontalOverflow: true, valueFitsCircle: true, cardFitsViewport: true })
      expect(geometry.minVerticalGap).toBeGreaterThanOrEqual(7)
    }
    fixture.assertComplete()
  })

  test('matches badge, hover and detailed score colors at 88 overall', async ({ page }) => {
    const original = 'Prepare an example note.'
    const output = 'Prepare one example note with a clear title.'
    const fixture = await installFixture(page, [
      { stage: 'optimize', evidence: original, response: output },
      {
        stage: 'evaluate',
        evidence: output,
        evaluationTarget: output,
        response: assessment([93, 89, 88, 78, 86], 88),
      },
    ])
    await prepare(page)
    await selectTemplate(page, professional)
    await optimize(page, original)
    const badge = getWorkspace(page, mode).getByTestId('score-badge-prompt-only')
    await expect(badge.getByTestId('score-value')).toHaveText('88', { timeout: 25000 })
    await badge.hover()
    const hover = page.getByTestId('evaluation-hover-score-summary')
    await expect(hover).toBeVisible()
    const appearance = (element: Element) => {
      const style = getComputedStyle(element)
      return [style.color, style.backgroundColor]
    }
    const semanticTone = (element: Element) => (element as HTMLElement).style.getPropertyValue('--score-color').trim()
    const badgeColor = await badge.evaluate(appearance)
    const hoverTag = hover.locator('.score-tag')
    const hoverColor = await hoverTag.evaluate(appearance)
    const hoverTone = await hoverTag.evaluate(semanticTone)
    const hoverDims = await page.locator('.evaluation-hover-card .dimension-row').evaluateAll(
      (elements) => elements.map((element) => (element as HTMLElement).style.getPropertyValue('--score-color').trim()),
    )
    await hover.click()
    const drawer = page.getByTestId('evaluation-panel-drawer')
    await expect(drawer).toBeVisible()
    const detailColor = await drawer.locator('.score-level-text').evaluate(appearance)
    const detailTone = await drawer.locator('.score-section').evaluate(semanticTone)
    const detailDims = await drawer.locator('.dimension-item').evaluateAll(
      (elements) => elements.map((element) => (element as HTMLElement).style.getPropertyValue('--score-color').trim()),
    )
    expect(hoverTone).toBe('var(--ui-info)')
    expect(detailTone).toBe(hoverTone)
    expect(detailDims).toEqual(['var(--ui-success)', 'var(--ui-info)', 'var(--ui-info)', 'var(--ui-warning)', 'var(--ui-info)'])
    expect(hoverDims).toEqual(detailDims)
    expect(hoverColor).toEqual(detailColor)
    expect(badgeColor).toEqual(detailColor)
    fixture.assertComplete()
  })


  test('uses the five weighted dimensions, patches once, preserves the report, and stops above 90', async ({
    page,
  }) => {
    const report = '## Отчёт\nПроверено: пять макетов.'
    const original = 'Сделай описание выставки {{theme}}.\n\n' + report
    const before = 'Составь короткую заметку о выставке {{theme}}.\n\n' + report
    const after = before.replace('короткую заметку', 'заметку из трёх предложений')
    const fixture = await installFixture(page, [
      {
        stage: 'optimize',
        evidence: '⟦PO_KEEP_0_1⟧',
        protectedReference: { marker: '⟦PO_KEEP_0_1⟧', content: report },
        response: 'Составь короткую заметку о выставке {{theme}}.\n\n⟦PO_KEEP_0_1⟧',
      },
      {
        stage: 'evaluate',
        evidence: before,
        response: assessment([78, 81, 82, 85, 85], 99, [
          patch('Проверено: пять макетов.', 'Проверено: один макет.'),
          patch('короткую заметку', 'заметку из трёх предложений'),
        ]),
      },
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

  test('honors an explicit three-evaluation budget and never applies an unscored final patch', async ({
    page,
  }) => {
    const original = 'Опиши учебную тренировку.'
    const before = 'Напиши текст.'
    const revised = 'Напиши текст из двух частей.'
    const final = 'Напиши текст из двух частей, с примером.'
    const scores: [number, number, number, number, number] = [80, 80, 80, 80, 80]
    const fixture = await installFixture(page, [
      { stage: 'optimize', evidence: original, response: before },
      { stage: 'evaluate', evidence: before, response: assessment(scores, 99, [patch(before, revised)]) },
      { stage: 'evaluate', evidence: revised, response: assessment(scores, 99, [patch(revised, final)]) },
      {
        stage: 'evaluate',
        evidence: final,
        response: assessment(scores, 99, [patch(final, 'Напиши текст с двумя примерами.')]),
      },
    ])
    await prepare(page)
    await selectTemplate(page, professional90)
    await chooseBudget(page, 8)
    await chooseBudget(page, 3)
    await optimize(page, original)
    await expect(page.getByTestId('basic-user-quality-review')).toContainText(
      '80/100 · лимит 3 оценок исчерпан',
      { timeout: 25000 },
    )
    await expectOutput(page, final)
    await expect(page.getByTestId('basic-user-cancel-review')).toHaveCount(0)
    fixture.assertComplete()
  })

  test('extended mode uses targeted diagnosis then a full rewrite, assessing each new exact snapshot', async ({
    page,
  }) => {
    const original = 'Prepare a study checklist.'
    const texts = [
      'List the reading.',
      'List the reading in order.',
      'List the ordered reading with completion criteria.',
    ]
    const first = { ...JSON.parse(assessment([71, 71, 71, 71, 71], 100)), improvements: ['Clarify order'] }
    const plan: Reply[] = [
      { stage: 'optimize', evidence: original, response: texts[0] },
      { stage: 'evaluate', evidence: texts[0], evaluationTarget: texts[0], response: JSON.stringify(first) },
      { stage: 'optimize', evidence: 'Clarify order', response: texts[1] },
      {
        stage: 'evaluate',
        evidence: texts[1],
        evaluationTarget: texts[1],
        response: assessment([83, 83, 83, 83, 83], 100),
      },
      { stage: 'optimize', evidence: texts[1], response: texts[2] },
      {
        stage: 'evaluate',
        evidence: texts[2],
        evaluationTarget: texts[2],
        response: assessment([93, 93, 93, 93, 93], 1),
      },
    ]
    const fixture = await installFixture(page, plan)
    await prepare(page)
    await selectTemplate(page, professional90)
    await page.getByTestId('basic-user-extended-review').check()
    await optimize(page, original)
    await expect(page.getByTestId('basic-user-quality-review')).toContainText('Цель достигнута: 93/100', {
      timeout: 25000,
    })
    await expectOutput(page, texts[2])
    await expect(page.getByTestId('quality-score-timeline')).toContainText('Целевая доработка')
    await expect(page.getByTestId('quality-score-timeline')).toContainText('Переработка по диагностике')
    fixture.assertComplete()
  })

  test('restores the measured best after a regression through History → Use and reload without another call', async ({
    page,
  }) => {
    const versions = ['First note.', 'Second note.', 'Third note.']
    const original = 'Prepare a short field note.'
    const plan: Reply[] = [{ stage: 'optimize', evidence: original, response: versions[0] }]
    for (const [i, score] of [85, 88, 82].entries()) {
      plan.push({
        stage: 'evaluate',
        evidence: versions[i],
        evaluationTarget: versions[i],
        response: assessment(
          [score, score, score, score, score],
          100,
          i < 2 ? [patch(versions[i], versions[i + 1])] : [],
        ),
      })
    }
    const fixture = await installFixture(page, plan)
    await prepare(page)
    await selectTemplate(page, professional90)
    await optimize(page, original)
    await expect(page.getByTestId('basic-user-quality-review')).toContainText(
      '88/100 · цель 90 не достигнута',
    )
    await expectOutput(page, versions[1])
    const timeline = page.getByTestId('quality-score-timeline')
    await expect(timeline.locator('li')).toHaveCount(3)
    await expect(timeline.locator('li').last()).toContainText('82/100')
    await expect(timeline.locator('li').last()).toContainText('88')
    const badge = getWorkspace(page, mode).getByTestId('score-badge-prompt-only').getByTestId('score-value')
    await expect(badge).toHaveText('88')
    await page.getByTestId('prompt-panel-version-tag-v3').click()
    await expect(badge).toHaveText('82')
    await page
      .getByTestId('header-modal-actions')
      .getByRole('button', { name: /История/ })
      .click()
    const card = page.locator('.history-record').filter({ hasText: versions[1] })
    await expect(card.getByTestId('history-version-rating')).toContainText('Overall: 88/100')
    await expect(card.getByTestId('history-version-rating')).toContainText('Лучшая')
    await card.getByRole('button', { name: 'Использовать' }).click()
    await expectOutput(page, versions[1])
    await expect(badge).toHaveText('88')
    await page.reload()
    await expectOutput(page, versions[1])
    await expect(badge).toHaveText('88')
    await expect(timeline.locator('li')).toHaveCount(3)
    await page.getByTestId('basic-user-output').locator('textarea:visible').fill('Edited draft')
    await expect(badge).toHaveCount(0)
    fixture.assertComplete()
  })

  test('reload during an unscored candidate restores the exact best version without restarting the provider', async ({
    page,
  }) => {
    const original = 'Prepare a workshop description.',
      first = 'List activities.',
      next = 'List activities and deliverables.'
    const delayed = deferred()
    const fixture = await installFixture(page, [
      { stage: 'optimize', evidence: original, response: first },
      {
        stage: 'evaluate',
        evidence: first,
        response: assessment([87, 87, 87, 87, 87], 99, [patch(first, next)]),
      },
      {
        stage: 'evaluate',
        evidence: next,
        response: assessment([99, 99, 99, 99, 99], 1),
        gate: delayed.promise,
      },
    ])
    try {
      await prepare(page)
      await selectTemplate(page, professional90)
      await optimize(page, original)
      await expect.poll(() => fixture.requests.length).toBe(3)
      await expect(page.getByTestId('quality-score-timeline').locator('li')).toHaveCount(2)
      await page.reload()
      const badge = getWorkspace(page, mode).getByTestId('score-badge-prompt-only').getByTestId('score-value')
      await expect(badge).toHaveText('87')
      await expectOutput(page, first)
      await expect(page.getByTestId('basic-user-quality-review')).toContainText('87/100')
      await expect(page.getByTestId('basic-user-cancel-review')).toHaveCount(0)
      delayed.release()
      fixture.assertComplete()
    } finally {
      delayed.release()
    }
  })

  test('workspace copy passes the exact raw current Markdown to the browser in render, source and diff', async ({
    page,
    context,
  }) => {
    const source =
      '\r\n# Selected version\r\n\r\n| key | value |\r\n| --- | --- |\r\n| A | B |\r\n\r\n~~~js\r\nx()\r\n~~~\r\n  '
    await installFixture(page, [])
    await prepare(page)
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.evaluate((raw) => {
      const session = (
        document.querySelector('#app') as any
      ).__vue_app__.config.globalProperties.$pinia._s.get('basicUserSession')
      session.updatePrompt('Different original text')
      session.updateOptimizedResult({ optimizedPrompt: raw, reasoning: '', chainId: '', versionId: '' })
      const write = navigator.clipboard.writeText.bind(navigator.clipboard)
      Object.defineProperty(navigator.clipboard, 'writeText', {
        value: (text: string) => {
          ;(window as any).__rawClipboard = text
          return write(text)
        },
      })
    }, source)
    const out = page.getByTestId('basic-user-output')
    for (const label of ['Предпросмотр', 'Исходный текст', 'Сравнить']) {
      const view =
        label === 'Предпросмотр'
          ? out.getByTestId('output-view-preview')
          : label === 'Исходный текст'
            ? out.getByTestId('basic-user-output-view-source')
            : out.getByRole('button', { name: 'Сравнить', exact: true })
      await view.click()
      await page.evaluate(() => {
        ;(window as any).__rawClipboard = ''
      })
      const copy = out.getByTestId('basic-user-output-copy-action')
      await copy.focus()
      await copy.press('Enter')
      await expect.poll(() => page.evaluate(() => (window as any).__rawClipboard)).toBe(source)
      await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(source)
    }
  })

  test('deduplicates five identical diagnostics before counting distinct choices and preserves exact occurrences after sequential fixes', async ({
    page,
  }) => {
    const original = 'Prepare a study checklist.',
      optimized = 'Red. Red. Notes.'
    const first = { ...patch('Red.', 'Blue.'), occurrence: 1, instruction: 'Первое совпадение' }
    const repeated = { ...patch('Red.', 'Green.'), occurrence: 2, instruction: 'Второе совпадение' }
    const final = { ...patch('Notes.', 'Examples.'), instruction: 'Пример' }
    const fixture = await installFixture(page, [
      { stage: 'optimize', evidence: original, response: optimized },
      {
        stage: 'evaluate',
        evidence: optimized,
        evaluationTarget: optimized,
        response: assessment([82, 82, 82, 82, 82], 99, [
          first,
          repeated,
          { ...repeated },
          { ...repeated },
          { ...repeated },
          { ...repeated },
          final,
        ]),
      },
    ])
    await prepare(page)
    await selectTemplate(page, professional)
    await optimize(page, original)
    const badge = getWorkspace(page, mode).getByTestId('score-badge-prompt-only')
    await expect(badge.getByTestId('score-value')).toHaveText('82')
    await expect(page.getByTestId('basic-user-cancel-review')).toHaveCount(0)
    await badge.click()
    const drawer = page.getByTestId('evaluation-panel-drawer')
    const rows = drawer.getByTestId('diagnostic-patch-item')
    await expect(rows).toHaveCount(3)
    const row = (label: string) => rows.filter({ hasText: label })
    await expect(row('Второе совпадение')).toHaveCount(1)
    await expect(row('Второе совпадение')).toContainText('Вхождение №2')
    await row('Первое совпадение').locator('.patch-apply-btn').click()
    await expect(drawer.getByTestId('previous-diagnosis-notice')).toBeVisible()
    await expect(drawer.locator('.score-section--previous .score-value')).toHaveText('82')
    await expect(rows).toHaveCount(2)
    await expect(row('Первое совпадение')).toHaveCount(0)
    await expect(row('Второе совпадение')).toHaveCount(1)
    await expect(row('Второе совпадение')).toContainText('Вхождение №1')
    await row('Второе совпадение').locator('.patch-apply-btn').click()
    await expect(rows).toHaveCount(1)
    await expect(row('Второе совпадение')).toHaveCount(0)
    await row('Пример').locator('.patch-apply-btn').click()
    await expect(rows).toHaveCount(0)
    await expect(drawer).toBeVisible()
    await expect(drawer.locator('.score-section--previous .score-value')).toHaveText('82')
    await page.keyboard.press('Escape')
    await expectOutput(page, 'Blue. Green. Examples.')
    fixture.assertComplete()
  })

  test('legacy diagnostic data with five duplicate rows does not multiply the sidebar after a local patch', async ({
    page,
  }) => {
    const fixture = await installFixture(page, [])
    await prepare(page)
    await page.evaluate(() => {
      const app = (document.querySelector('#app') as any).__vue_app__
      const session = app.config.globalProperties.$pinia._s.get('basicUserSession')
      session.updatePrompt('Synthetic origin')
      session.updateOptimizedResult({
        optimizedPrompt: 'Begin. Red. Notes.',
        reasoning: '',
        chainId: '',
        versionId: '',
      })
      const root = document.querySelector('[data-testid="workspace"]') as any
      let provides = root.__vueParentComponent.provides,
        evaluation: any
      while (provides && !evaluation) {
        evaluation = Object.getOwnPropertySymbols(provides)
          .map((key) => provides[key])
          .find((value) => value?.state?.['prompt-only'] && value.showDetail)
        provides = Object.getPrototypeOf(provides)
      }
      const repeat = {
        op: 'replace',
        oldText: 'Red.',
        newText: 'Green.',
        instruction: 'Одинаковая диагностика',
      }
      evaluation.state['prompt-only'].result = {
        type: 'prompt-only',
        score: { overall: 80, dimensions: [] },
        summary: 'Synthetic legacy record',
        improvements: [],
        patchPlan: [
          { op: 'replace', oldText: 'Begin.', newText: 'Start.', instruction: 'Первая правка' },
          repeat,
          { ...repeat },
          { ...repeat },
          { ...repeat },
          { ...repeat },
          { op: 'replace', oldText: 'Notes.', newText: 'Examples.', instruction: 'Последняя правка' },
        ],
      }
      evaluation.showDetail('prompt-only')
    })
    const drawer = page.getByTestId('evaluation-panel-drawer')
    const rows = drawer.getByTestId('diagnostic-patch-item')
    await rows.filter({ hasText: 'Первая правка' }).locator('.patch-apply-btn').click()
    await expect(drawer.getByTestId('previous-diagnosis-notice')).toBeVisible()
    await expect(rows).toHaveCount(2)
    await expect(rows.filter({ hasText: 'Одинаковая диагностика' })).toHaveCount(1)
    await rows.filter({ hasText: 'Одинаковая диагностика' }).locator('.patch-apply-btn').click()
    await expect(rows).toHaveCount(1)
    await rows.filter({ hasText: 'Последняя правка' }).locator('.patch-apply-btn').click()
    await expect(rows).toHaveCount(0)
    await expect(drawer.locator('.score-section--previous .score-value')).toHaveText('80')
    await page.keyboard.press('Escape')
    await expectOutput(page, 'Start. Green. Examples.')
    fixture.assertComplete()
  })

  test('ordinary Basic User exposes a clickable loading indicator and keeps the remaining diagnosis open after sequential replacements', async ({
    page,
  }) => {
    const original = 'Prepare a study checklist.',
      optimized = 'List reading. Include notes.',
      patched = 'List ordered reading. Include notes.',
      final = 'List ordered reading. Include examples.'
    const delayed = deferred()
    const reEvaluation = deferred()
    const fixture = await installFixture(page, [
      { stage: 'optimize', evidence: original, response: optimized },
      {
        stage: 'evaluate',
        evidence: optimized,
        evaluationTarget: optimized,
        gate: delayed.promise,
        response: assessment([82, 82, 82, 82, 82], 99, [
          {
            ...patch('List reading.', 'List ordered reading.'),
            instruction: 'Уточните порядок чтения, чтобы получился понятный и воспроизводимый план для ученика. '.repeat(3),
          },
          patch('Include notes.', 'Include examples.'),
        ]),
      },
      {
        stage: 'evaluate',
        evidence: final,
        evaluationTarget: final,
        gate: reEvaluation.promise,
        response: assessment([93, 93, 93, 93, 93], 1),
      },
    ])
    try {
      await prepare(page)
      await selectTemplate(page, professional)
      await optimize(page, original)
      await expect.poll(() => fixture.requests).toEqual(['optimize', 'evaluate'])
      const badge = getWorkspace(page, mode).getByTestId('score-badge-prompt-only')
      const drawer = page.getByTestId('evaluation-panel-drawer')
      await expect(badge.getByTestId('score-loading')).toBeVisible()
      await expect(badge).toBeEnabled()
      await expect(badge).toHaveAttribute('aria-busy', 'true')
      await badge.click()
      await expect(drawer.locator('.evaluation-loading')).toBeVisible()
      await expect(drawer.locator('.score-value')).toHaveCount(0)
      delayed.release()
      await expect(drawer.locator('.score-value')).toHaveText('82')
      await expect(drawer.getByTestId('diagnostic-patch-item')).toHaveCount(2)
      const centering = await drawer.locator('.patch-header').first().evaluate((header) => {
        const tag = header.firstElementChild!.getBoundingClientRect()
        const instruction = header.querySelector('.patch-instruction')!.getBoundingClientRect()
        return { delta: Math.abs(tag.top + tag.height / 2 - instruction.top - instruction.height / 2), textHeight: instruction.height }
      })
      expect(centering.textHeight).toBeGreaterThan(24)
      expect(centering.delta).toBeLessThanOrEqual(1)
      await drawer.locator('.patch-apply-btn').first().click()
      await expect(drawer).toBeVisible()
      await expect(drawer.getByTestId('previous-diagnosis-notice')).toBeVisible()
      await expect(drawer.locator('.score-section--previous .score-value')).toHaveText('82')
      await expect(drawer.getByTestId('previous-dimensions').locator('.dimension-score')).toHaveText(['82', '82', '82', '82', '82'])
      const gap = await drawer.locator('.evaluation-sections').evaluate((element) => {
        const panels = [...element.children].filter((child) => child.getBoundingClientRect().height > 0)
        return panels.slice(1).map((child, i) => child.getBoundingClientRect().top - panels[i].getBoundingClientRect().bottom)
      })
      expect(gap.length).toBeGreaterThanOrEqual(2)
      expect(gap.every((space) => Math.abs(space - 16) <= 1)).toBe(true)
      await expect(drawer.getByTestId('diagnostic-patch-item')).toHaveCount(1)
      await expect(drawer.getByTestId('diagnostic-patch-item')).toContainText('Include notes.')
      await page.keyboard.press('Escape')
      await expect(drawer).not.toBeVisible()
      await expectOutput(page, patched)
      await expect(badge.getByTestId('score-value')).toHaveText('82')
      await expect(badge).toHaveClass(/--stale/)
      await expect(badge).toHaveAttribute('aria-label', /Предыдущая оценка: 82/)
      await badge.hover()
      const hover = page.locator('.evaluation-hover-card:visible')
      await expect(hover.locator('.stale-alert')).toBeVisible()
      await expect(hover.locator('.dimension-score')).toHaveText(['82', '82', '82', '82', '82'])
      await badge.click()
      await expect(drawer.getByTestId('diagnostic-patch-item')).toHaveCount(1)
      await drawer.locator('.patch-apply-btn').click()
      await expect(drawer).toBeVisible()
      await expect(drawer.getByTestId('diagnostic-patch-item')).toHaveCount(0)
      await expect(drawer.locator('.score-section--previous .score-value')).toHaveText('82')
      expect(fixture.requests).toEqual(['optimize', 'evaluate'])
      await drawer.getByTestId('evaluation-panel-re-evaluate').click()
      await expect(badge.getByTestId('score-loading')).toBeVisible()
      const spacing = await badge.evaluate((element) => {
        const spinner = element.querySelector('[data-testid="score-loading"]')!.getBoundingClientRect()
        const label = element.querySelector('.score-badge-value')!.getBoundingClientRect()
        return label.left - spinner.right
      })
      expect(spacing).toBeGreaterThanOrEqual(5)
      await expect(badge.getByTestId('score-value')).toHaveText('82')
      reEvaluation.release()
      await expect(drawer.locator('.score-value')).toHaveText('93')
      await expect(drawer.getByTestId('previous-dimensions')).toHaveCount(0)
      await expect(drawer.getByTestId('current-dimensions').locator('.dimension-score')).toHaveText(['93', '93', '93', '93', '93'])
      await expect(drawer.getByTestId('previous-diagnosis-notice')).toHaveCount(0)
      await page.keyboard.press('Escape')
      await expectOutput(page, final)
      fixture.assertComplete()
    } finally {
      delayed.release()
      reEvaluation.release()
    }
  })

  test('keeps all previous criteria after undo restores a rated version and redo reapplies a replacement', async ({ page }) => {
    const original = 'Prepare a neutral note.',
      optimized = 'List reading. Include notes.',
      patched = 'List ordered reading. Include notes.'
    const fixture = await installFixture(page, [
      { stage: 'optimize', evidence: original, response: optimized },
      {
        stage: 'evaluate',
        evidence: optimized,
        evaluationTarget: optimized,
        response: assessment([78, 57, 86, 45, 60], 68, [patch('List reading.', 'List ordered reading.')]),
      },
    ])
    await prepare(page)
    await selectTemplate(page, professional)
    await optimize(page, original)
    const badge = getWorkspace(page, mode).getByTestId('score-badge-prompt-only')
    await expect(badge.getByTestId('score-value')).toHaveText('68')
    await badge.click()
    const drawer = page.getByTestId('evaluation-panel-drawer')
    await drawer.locator('.patch-apply-btn').click()
    await expect(drawer.getByTestId('previous-dimensions').locator('.dimension-score')).toHaveText(['78', '57', '86', '45', '60'])
    await page.keyboard.press('Escape')
    await expectOutput(page, patched)
    const editor = page.getByTestId('basic-user-output').locator('textarea')
    await editor.focus()
    await page.keyboard.press('Control+z')
    await expectOutput(page, optimized)
    await expect(badge.getByTestId('score-value')).toHaveText('68')
    await editor.focus()
    await page.keyboard.press('Control+y')
    await expectOutput(page, patched)
    await expect(badge).toHaveAttribute('aria-label', /Предыдущая оценка: 68/)
    await badge.click()
    await expect(drawer.getByTestId('previous-dimensions').locator('.dimension-score')).toHaveText(['78', '57', '86', '45', '60'])
    await expect(drawer.getByTestId('diagnostic-patch-item')).toHaveCount(0)
    fixture.assertComplete()
  })

  test('keeps the previous score after cancellation, failure and source edit without carrying obsolete patches', async ({ page }) => {
    test.info().annotations.push({ type: 'expected-synthetic-optimizer-error' })
    const original = 'Prepare a checklist.', optimized = 'Read. Write.', patched = 'Read carefully. Write.'
    const gate = deferred()
    const fixture = await installFixture(page, [
      { stage: 'optimize', evidence: original, response: optimized },
      { stage: 'evaluate', evidence: optimized, response: assessment([82, 82, 82, 82, 82], 1, [patch('Read.', 'Read carefully.'), patch('Write.', 'Write notes.')]) },
      { stage: 'evaluate', evidence: patched, gate: gate.promise, response: assessment([97, 97, 97, 97, 97], 1) },
      { stage: 'evaluate', evidence: patched, response: '', fail: true },
    ])
    try {
      await prepare(page)
      await selectTemplate(page, professional)
      await optimize(page, original)
      const badge = getWorkspace(page, mode).getByTestId('score-badge-prompt-only')
      await expect(badge.getByTestId('score-value')).toHaveText('82')
      await badge.click()
      const drawer = page.getByTestId('evaluation-panel-drawer')
      await drawer.locator('.patch-apply-btn').first().click()
      await drawer.getByTestId('evaluation-panel-re-evaluate').click()
      await expect(drawer.getByTestId('previous-rating-loading')).toContainText('82')
      await expect(drawer.getByTestId('previous-dimensions-loading').locator('li')).toHaveCount(5)
      await expect(badge.getByTestId('score-value')).toHaveText('82')
      await expect.poll(() => fixture.requests.length).toBe(3)
      await drawer.getByTestId('evaluation-panel-stop').click()
      gate.release()
      await expect(drawer.locator('.score-section--previous .score-value')).toHaveText('82')
      await expect(drawer.getByTestId('diagnostic-patch-item')).toHaveCount(1)
      await drawer.getByTestId('evaluation-panel-re-evaluate').click()
      await expect.poll(() => fixture.requests.length).toBe(4)
      await expect(drawer.locator('.score-section--previous .score-value')).toHaveText('82')
      await expect(drawer.getByTestId('diagnostic-patch-item')).toHaveCount(1)
      await page.keyboard.press('Escape')
      await fillOriginalPrompt(page, mode, 'Edited checklist source.')
      await expect(badge).toHaveAttribute('aria-label', /Предыдущая оценка: 82/)
      await expect(badge.getByTestId('score-value')).toHaveText('82')
      await badge.click()
      await expect(drawer.locator('.score-section--previous .score-value')).toHaveText('82')
      await expect(drawer.getByTestId('diagnostic-patch-item')).toHaveCount(0)
      fixture.assertComplete()
    } finally {
      gate.release()
    }
  })

  test('source edit preserves both previous ratings without sending another model request', async ({ page }) => {
    const original = 'Prepare a project checklist.'
    const optimized = 'List three tasks and a deadline.'
    const fixture = await installFixture(page, [
      { stage: 'optimize', evidence: original, response: optimized },
      { stage: 'evaluate', evidence: optimized, evaluationTarget: optimized,
        response: assessment([88, 88, 88, 88, 88], 88, [patch('deadline', 'date')]) },
    ])
    await prepare(page)
    await selectTemplate(page, professional)
    await optimize(page, original)
    const badge = getWorkspace(page, mode).getByTestId('score-badge-prompt-only')
    const originalBadge = page.getByTestId('original-review-entry').getByTestId('original-score-badge-prompt-only')
    await expect(badge.getByTestId('score-value')).toHaveText('88')
    await expect(originalBadge.getByTestId('score-value')).toHaveText('63')
    await fillOriginalPrompt(page, mode, original + ' Include an owner.')
    await expect(badge).toHaveAttribute('aria-label', /Предыдущая оценка: 88/)
    await expect(originalBadge).toHaveAttribute('aria-label', /Предыдущая оценка: 63/)
    await badge.click()
    const drawer = page.getByTestId('evaluation-panel-drawer')
    await expect(drawer.getByTestId('diagnostic-patch-item')).toHaveCount(0)
    await expect(drawer.locator('.score-section--previous .score-value')).toHaveText('88')
    fixture.assertComplete()
  })

  test('wraps long version tooltips inside the viewport and spaces separate improvement cards', async ({ page }) => {
    const original = 'Explain a subject.', optimized = 'Explain context and an example.'
    const suggestions = ['Specify a concrete example for readers. '.repeat(5), 'Use a distinct format for the second suggestion. '.repeat(4), 'Keep the conclusion short.']
    const fixture = await installFixture(page, [
      { stage: 'optimize', evidence: original, response: optimized },
      { stage: 'evaluate', evidence: optimized, response: assessment([85, 85, 85, 85, 85], 1, [], suggestions) },
    ])
    await prepare(page)
    await selectTemplate(page, professional)
    await optimize(page, original)
    const v0 = page.getByTestId('prompt-panel-version-tag-v0')
    const badge = getWorkspace(page, mode).getByTestId('score-badge-prompt-only')
    await expect(badge.getByTestId('score-value')).toHaveText('85')
    // At 1024px the workspace switches to a mobile version picker, not a tooltip.
    for (const width of [2560, 1200]) {
      await page.setViewportSize({ width, height: 1000 })
      await expect(v0).toBeVisible({ timeout: 8000 })
      await v0.hover()
      const tooltip = page.locator('.n-tooltip:visible').last()
      await expect(tooltip).toBeVisible()
      const bounds = await tooltip.evaluate((element) => {
        const box = element.getBoundingClientRect()
        return { width: box.width, left: box.left, right: box.right, height: box.height,
          overflowing: element.scrollWidth > element.clientWidth + 1, viewport: innerWidth }
      })
      expect(bounds.width).toBeLessThanOrEqual(421)
      expect(bounds.left).toBeGreaterThanOrEqual(-1)
      expect(bounds.right).toBeLessThanOrEqual(bounds.viewport + 1)
      expect(bounds.height).toBeGreaterThan(32)
      expect(bounds.overflowing).toBe(false)
      await page.mouse.move(10, 10)
      await expect(tooltip).not.toBeVisible()
    }
    await page.setViewportSize({ width: 1440, height: 1000 })
    await v0.focus()
    await expect(page.locator('.n-tooltip:visible').last()).toBeVisible()
    await page.keyboard.press('Escape')
    await badge.hover()
    const list = page.getByTestId('hover-improvements')
    const cards = list.getByRole('listitem')
    await expect(cards).toHaveCount(3)
    for (let i = 0; i < 3; i++) {
      const metrics = await cards.nth(i).evaluate((element) => {
        const card = element.getBoundingClientRect(), button = element.querySelector('button')!.getBoundingClientRect()
        const next = element.nextElementSibling?.getBoundingClientRect()
        const text = element.querySelector('.improvement-text')!.getBoundingClientRect()
        return { border: parseFloat(getComputedStyle(element).borderTopWidth), innerGap: button.top - text.bottom,
          outerGap: next ? next.top - card.bottom : null, overflow: element.scrollWidth > element.clientWidth + 1 }
      })
      expect(metrics.border).toBe(1)
      expect(metrics.innerGap).toBeGreaterThanOrEqual(4)
      if (metrics.outerGap !== null) expect(metrics.outerGap).toBeGreaterThan(metrics.innerGap)
      expect(metrics.overflow).toBe(false)
    }
    await cards.nth(1).getByRole('button').click()
    await expect(page.getByTestId('prompt-panel-iterate-input').locator('textarea')).toHaveValue(suggestions[1])
    // Opening the iterate editor is local; it must never make another provider call.
    fixture.assertComplete()
  })

  test('cancelled ordinary optimization does not start an evaluation even if its delayed response arrives', async ({
    page,
  }) => {
    const original = 'Prepare another workshop.',
      delayed = deferred()
    const fixture = await installFixture(page, [
      { stage: 'optimize', evidence: original, response: 'Never use this result.', gate: delayed.promise },
    ])
    try {
      await prepare(page)
      await selectTemplate(page, professional)
      await optimize(page, original)
      await expect.poll(() => fixture.requests).toEqual(['optimize'])
      await page.getByTestId('basic-user-cancel-review').click()
      await expect.poll(() => fixture.aborted).toContain(0)
      delayed.release()
      await expect(page.getByTestId('basic-user-cancel-review')).toHaveCount(0)
      await expect(page.getByTestId('score-badge-prompt-only')).toHaveCount(0)
      fixture.assertComplete()
    } finally {
      delayed.release()
    }
  })

  test('an ordinary optimization error does not start an evaluation', async ({ page }, testInfo) => {
    testInfo.annotations.push({ type: 'expected-synthetic-optimizer-error' })
    const original = 'Prepare a short reading plan.'
    const fixture = await installFixture(page, [
      { stage: 'optimize', evidence: original, response: '', fail: true },
    ])
    await prepare(page)
    await selectTemplate(page, professional)
    await optimize(page, original)
    await expect.poll(() => fixture.requests).toEqual(['optimize'])
    await expect(page.getByText(/PO_SYNTHETIC_OPTIMIZE_FAILURE/).last()).toBeVisible()
    await expect(page.getByTestId('basic-user-optimize-button')).toBeEnabled()
    await expect(page.getByTestId('score-badge-prompt-only')).toHaveCount(0)
    fixture.assertComplete()
  })

  test('ordinary Basic System also opens the exact automatic analysis during loading', async ({ page }) => {
    const original = 'You are a reading tutor.',
      result = 'Guide the reader through two examples.'
    const delayed = deferred()
    const fixture = await installFixture(page, [
      { stage: 'optimize', evidence: original, response: result },
      {
        stage: 'evaluate',
        evidence: result,
        evaluationTarget: result,
        gate: delayed.promise,
        response: assessment([91, 91, 91, 91, 91], 1),
      },
    ])
    try {
      await page.setViewportSize({ width: 1440, height: 1000 })
      await page.goto('/#/basic/system')
      const system = getWorkspace(page, 'basic-system')
      await expect(system).toBeVisible()
      await addTextConnectionFixture(page)
      await selectModelConfiguration(page, page.getByTestId('basic-system-model-select'), /Test connection/)
      await fillOriginalPrompt(page, 'basic-system', original)
      await clickOptimizeButton(page, 'basic-system')
      const badge = system.getByTestId('score-badge-prompt-only')
      await expect(badge.getByTestId('score-loading')).toBeVisible()
      await badge.click()
      const drawer = page.getByTestId('evaluation-panel-drawer')
      await expect(drawer.locator('.evaluation-loading')).toBeVisible()
      await expect(drawer.getByTestId('analysis-submitted-prompt')).toHaveText(result)
      delayed.release()
      await expect(drawer.locator('.score-value')).toHaveText('91')
      fixture.assertComplete()
    } finally {
      delayed.release()
    }
  })

  test('ordinary Professional with fresh default auto-analysis evaluates the exact new output only once', async ({
    page,
  }) => {
    const original = 'Опиши новый школьный плакат.'
    const output = 'Составь краткое описание школьного плаката.\n- Укажи тему и две детали.'
    const fixture = await installFixture(page, [
      { stage: 'optimize', evidence: original, response: output },
      {
        stage: 'evaluate',
        evidence: output,
        evaluationTarget: output,
        response: assessment([90, 88, 84, 80, 82], 5),
      },
    ])
    await prepare(page)
    await page.getByTestId('header-tools-menu-trigger').click()
    await page.getByTestId('header-settings').click()
    await expect(page.getByTestId('auto-analyze-setting')).toHaveAttribute('aria-checked', 'true')
    await page.keyboard.press('Escape')
    await selectTemplate(page, professional)
    // Seed a prior result, so evaluating either the original or stale optimized
    // version instead of the completed rewrite would fail the wire assertion.
    await page.evaluate(() => {
      const session = (
        document.querySelector('#app') as any
      ).__vue_app__.config.globalProperties.$pinia._s.get('basicUserSession')
      session.updatePrompt('Опиши старый учебный макет.')
      session.updateOptimizedResult({
        optimizedPrompt: 'Предыдущий результат обработки.',
        reasoning: '',
        chainId: '',
        versionId: '',
      })
    })
    await optimize(page, original)
    const badge = getWorkspace(page, mode).getByTestId('score-badge-prompt-only')
    await expect(badge.getByTestId('score-value')).toHaveText('86', { timeout: 25000 })
    await expect(badge).not.toHaveClass(/evaluation-score-badge-btn--stale/)
    await expect(page.getByTestId('basic-user-quality-review')).toHaveCount(0)
    await expectOutput(page, output)
    fixture.assertComplete()
  })

  test('persists opt-out through the real settings control and reload; ordinary optimization reviews only the original', async ({
    page,
  }) => {
    const original = 'Опиши выставочный стенд.'
    const output = 'Составь короткое описание выставочного стенда.'
    const fixture = await installFixture(page, [{ stage: 'optimize', evidence: original, response: output }])
    await prepare(page)
    await page.getByTestId('header-tools-menu-trigger').click()
    await page.getByTestId('header-settings').click()
    const setting = page.getByTestId('auto-analyze-setting')
    await expect(setting).toHaveAttribute('aria-checked', 'true')
    await setting.click()
    await expect(setting).toHaveAttribute('aria-checked', 'false')
    await expect
      .poll(() =>
        page.evaluate(async (key) => {
          const root = document.querySelector('[data-testid="workspace"]') as any
          return root.__vueParentComponent.provides.services.value.preferenceService.get(key, null)
        }, autoPreference),
      )
      .toBe('false')
    await page.reload()
    await expect(getWorkspace(page, mode)).toBeVisible({ timeout: 30000 })
    await page.getByTestId('header-tools-menu-trigger').click()
    await page.getByTestId('header-settings').click()
    await expect(setting).toHaveAttribute('aria-checked', 'false')
    await page.keyboard.press('Escape')
    await selectModelConfiguration(page, page.getByTestId('basic-user-model-select'), /Test connection/)
    await selectTemplate(page, professional)
    await optimize(page, original)
    await expectOutput(page, output)
    await expect(page.getByTestId('basic-user-quality-review')).toHaveCount(0)
    const evaluationEntry = getWorkspace(page, mode).locator('.evaluation-entry')
    await expect(evaluationEntry.getByText('Не оценено', { exact: true })).toHaveCount(0)
    await expect(evaluationEntry.getByRole('button', { name: 'Анализировать' })).toBeEnabled()
    await expect.poll(() => fixture.sourceRequests).toEqual([original])
    fixture.assertComplete()
  })

  for (const trigger of ['cancel-button', 'changed-input'] as const) {
    test(`stops a delayed review after ${trigger}; a new request cannot inherit the stale patch`, async ({
      page,
    }) => {
      const original = 'Опиши старый учебный макет.'
      const before = 'Составь описание старого макета.'
      const newInput = 'Опиши новый учебный постер.'
      const newOutput = 'Составь описание нового плаката.'
      const delayed = deferred()
      const fixture = await installFixture(page, [
        { stage: 'optimize', evidence: original, response: before },
        {
          stage: 'evaluate',
          evidence: before,
          response: assessment([80, 80, 80, 80, 80], 99, [patch(before, 'Не применять устаревшую правку.')]),
          gate: delayed.promise,
        },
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
          await page.evaluate((input) => {
            const app = (document.querySelector('#app') as any).__vue_app__
            app.config.globalProperties.$pinia._s.get('basicUserSession').updatePrompt(input)
          }, newInput)
        }
        await expect(page.getByTestId('basic-user-cancel-review')).toHaveCount(0)
        await expect.poll(() => fixture.aborted).toContain(1)
        await expectOutput(page, before)
        await optimize(page, newInput)
        await expect(page.getByTestId('basic-user-quality-review')).toContainText('Цель достигнута: 95/100', {
          timeout: 25000,
        })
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
