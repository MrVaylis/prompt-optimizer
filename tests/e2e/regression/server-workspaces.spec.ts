import { test, expect, type Page } from '@playwright/test'
import { createRequire } from 'node:module'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { registerWorkspaceRoutes } from '../../../packages/mcp-server/src/workspace-http'

const requireMcp = createRequire(resolve('packages/mcp-server/package.json'))
const express = requireMcp('express')
const client = { 'X-Workspace-Client': '1' }
let server: Server, origin: string, release: () => void, directory: string
test.beforeAll(async () => {
  directory = mkdtempSync(join(tmpdir(), 'optimizer-browser-'))
  const app = express()
  release = registerWorkspaceRoutes(app, directory)
  app.get('/config.js', (_req, res) => {
    res.type('js').send('window.runtime_config={SERVER_WORKSPACES:true}')
  })
  app.use(express.static(resolve('packages/web/dist')))
  server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  origin = 'http://127.0.0.1:' + (server.address() as AddressInfo).port
})
test.afterAll(async () => {
  if (server) {
    server.closeAllConnections()
    await new Promise<void>((ok) => server.close(() => ok()))
  }
  release?.()
  if (directory) rmSync(directory, { recursive: true, force: true })
})
test.use({ serviceWorkers: 'block', viewport: { width: 1440, height: 960 } })

const strip = (p: Page) => p.getByTestId('workspace-sessions')
const selected = (p: Page) => strip(p).locator('button[aria-current="page"]')
// The shared MainLayout grows its direct children. Check the actual built page,
// not just the navigation's declared wrap rules: a compact intrinsic strip must
// not claim a share of the remaining viewport from the editor below it.
async function expectCompactStrip(p: Page, singleLine: boolean) {
  await expect
    .poll(() =>
      strip(p).evaluate((el, singleLine) => {
        const nav = el.getBoundingClientRect()
        const boxes = Array.from(el.querySelectorAll('.session-pill, .session-add')).map((node) =>
          node.getBoundingClientRect(),
        )
        const top = Math.min(...boxes.map((r) => r.top)),
          bottom = Math.max(...boxes.map((r) => r.bottom))
        return {
          intrinsic: nav.height - (bottom - top) <= 18,
          fullyVisible: boxes.every((r) => r.top >= nav.top - 1 && r.bottom <= nav.bottom + 1),
          noVerticalClipping: el.scrollHeight <= el.clientHeight + 1,
          noHorizontalScroll: el.scrollWidth <= el.clientWidth + 1,
          compact: !singleLine || nav.height <= 60,
        }
      }, singleLine),
    )
    .toEqual({
      intrinsic: true,
      fullyVisible: true,
      noVerticalClipping: true,
      noHorizontalScroll: true,
      compact: true,
    })
}
const input = (p: Page) =>
  p.getByTestId('basic-user-input').locator('textarea:visible,[contenteditable="true"]:visible').first()
async function draft(p: Page, text: string) {
  const field = input(p)
  await field.fill(text)
  await expect
    .poll(async () => {
      const id = await p.evaluate(() => sessionStorage.getItem('po:server-workspace'))
      return JSON.stringify(
        await (await p.request.get(origin + '/api/workspaces/' + id, { headers: client })).json(),
      )
    })
    .toContain(text)
}
async function value(p: Page) {
  return input(p).evaluate((e) => (e as HTMLTextAreaElement).value ?? e.textContent ?? '')
}
test('real storage: separate new tabs, persisted drafts, reload, rename, delete/cancel, settings and narrow rows', async ({
  context,
}) => {
  test.setTimeout(100_000)
  await context.route(
    (url) => url.origin !== origin,
    (route) => route.abort(),
  )
  const a = await context.newPage()
  await a.goto(origin + '/#/basic/user')
  await expect(selected(a)).toHaveText('Сессия 1')
  await draft(a, 'Рабочий пример A')
  const b = await context.newPage()
  await b.goto(origin + '/#/basic/user')
  await expect(selected(b)).toHaveText('Сессия 2')
  await expect(input(b)).toBeVisible()
  expect(await value(b)).not.toContain('Рабочий пример A')
  await draft(b, 'Рабочий пример B')
  await a.reload()
  await expect(selected(a)).toHaveText('Сессия 1')
  await expect.poll(() => value(a)).toContain('Рабочий пример A')
  await b.reload()
  await expect.poll(() => value(b)).toContain('Рабочий пример B')
  await expect(strip(a).getByRole('button', { name: 'Сессия 2', exact: true })).toBeVisible()
  await strip(a).getByRole('button', { name: 'Переименовать: Сессия 1' }).click()
  const dialog = a.getByRole('dialog')
  await dialog.getByRole('textbox').fill('Работа')
  await dialog.getByRole('button', { name: 'Сохранить' }).click()
  await expect(selected(a)).toHaveText('Работа')
  await expect(strip(b).getByRole('button', { name: 'Работа', exact: true })).toBeVisible()
  await a.getByTestId('header-tools-menu-trigger').click()
  await a.getByTestId('header-settings').click()
  await expect(a.locator('.workspace-settings label').first()).toContainText('Для новых сессий')
  const options = a.locator('.workspace-settings .n-select')
  await options.first().click()
  await a.getByText('48 часов', { exact: true }).click()
  await expect(options.first()).toContainText('48 часов')
  await expect(options.nth(1)).toContainText('Бессрочно')
  await a.keyboard.press('Escape')
  const c = await context.newPage()
  await c.goto(origin + '/#/pro/variable')
  await expect(selected(c)).toHaveText('Сессия 3')
  const catalog = async () =>
    await (await a.request.get(origin + '/api/workspaces', { headers: client })).json()
  expect((await catalog()).sessions.map((x: { ttl: number }) => x.ttl)).toEqual([0, 0, 48])
  await c.goto(origin + '/#/video/create')
  await expect(strip(c)).toBeVisible()
  await strip(a).getByRole('button', { name: 'Закрыть сессию: Сессия 2' }).click()
  await expect(dialog).toContainText('Записи в истории останутся')
  await dialog.getByRole('button', { name: 'Отмена', exact: true }).click()
  await expect(strip(a).getByRole('button', { name: 'Сессия 2', exact: true })).toBeVisible()
  await strip(a).getByRole('button', { name: 'Закрыть сессию: Сессия 2' }).click()
  await dialog.getByRole('button', { name: 'Закрыть сессию', exact: true }).click()
  await expect(strip(a).getByRole('button', { name: 'Сессия 2', exact: true })).toHaveCount(0)
  expect((await catalog()).sessions.length).toBe(2)
  // Deleted B recovers its own edited draft without reviving or overwriting a closed row.
  await draft(b, 'Рабочий пример B восстановлен')
  await expect(selected(b)).toHaveText('Сессия 4')
  // A browser opener copies sessionStorage into its child; that must not restore A's draft.
  const childPromise = a.waitForEvent('popup')
  await a.evaluate(() => {
    window.open(location.href, '_blank')
  })
  const cloned = await childPromise
  await expect(selected(cloned)).toHaveText('Сессия 5')
  await expect(input(cloned)).toBeVisible()
  expect(await value(cloned)).toBe('')
  await cloned.close()
  await a.setViewportSize({ width: 320, height: 800 })
  const boxes = await strip(a)
    .locator('.session-pill')
    .evaluateAll((nodes) =>
      nodes.map((el) => {
        const r = el.getBoundingClientRect()
        return { left: r.left, right: r.right, y: r.y }
      }),
    )
  expect(boxes.every((r) => r.left >= 0 && r.right <= 321)).toBeTruthy()
  expect(new Set(boxes.map((r) => r.y)).size).toBeGreaterThan(1)
  await expectCompactStrip(a, false)
})
test('concurrent edits of an explicitly shared session are retained in two server revisions, never silently overwritten', async ({
  context,
}) => {
  test.setTimeout(75_000)
  await context.route(
    (url) => url.origin !== origin,
    (route) => route.abort(),
  )
  const a = await context.newPage(),
    b = await context.newPage()
  await a.goto(origin + '/#/basic/user')
  await expect(selected(a)).toHaveText('Сессия 1')
  await draft(a, 'До параллельной правки')
  await b.goto(origin + '/#/basic/user')
  await expect(selected(b)).toHaveText('Сессия 2')
  await strip(b).getByRole('button', { name: 'Сессия 1', exact: true }).click()
  await expect(selected(b)).toHaveText('Сессия 1')
  await expect.poll(() => value(b)).toContain('До параллельной правки')
  await draft(a, 'Первая независимая версия')
  await draft(b, 'Вторая независимая версия')
  await expect(selected(b)).toHaveText('Сессия 3')
  expect(await value(a)).toContain('Первая независимая версия')
  await a.reload()
  await expect.poll(() => value(a)).toContain('Первая независимая версия')
  await b.reload()
  await expect.poll(() => value(b)).toContain('Вторая независимая версия')
})

test('parallel model requests in distinct tabs keep their own output, analysis and Logs', async ({
  context,
}) => {
  test.setTimeout(75000)
  await context.route(
    (url) => url.origin !== origin,
    (route) => route.abort(),
  )
  await context.route(origin + '/config.js', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body:
        'window.runtime_config=' +
        JSON.stringify({
          SERVER_WORKSPACES: true,
          VITE_CUSTOM_API_KEY: 'synthetic-local-only',
          VITE_CUSTOM_API_BASE_URL: origin + '/model/v1',
          VITE_CUSTOM_API_MODEL: 'fixture-model',
        }),
    }),
  )
  const pending = new Map<string, () => void>(),
    seen: string[] = []
  let hold = true
  await context.route(origin + '/model/v1/**', async (route) => {
    const req = route.request()
    if (req.method() === 'GET') {
      await route.fulfill({ json: { object: 'list', data: [{ id: 'fixture-model', object: 'model' }] } })
      return
    }
    const data = req.postDataJSON()
    const user = data.messages.filter((m: { role: string }) => m.role === 'user').at(-1)?.content ?? ''
    const letter = user.includes('План для A') ? 'A' : user.includes('План для B') ? 'B' : null
    if (!letter) {
      await route.fulfill({ status: 422, json: { error: 'unexpected fixture input' } })
      return
    }
    const stage = user.includes('workspacePrompt') ? 'evaluate' : 'optimize'
    seen.push(letter + ':' + stage)
    if (stage === 'optimize' && hold) await new Promise<void>((done) => pending.set(letter, done))
    const result =
      stage === 'optimize'
        ? 'План для ' + letter + ': проверь формат.'
        : JSON.stringify({
            score: {
              overall: 94,
              dimensions: [
                'goalClarity',
                'instructionCompleteness',
                'structuralExecutability',
                'ambiguityControl',
                'robustness',
              ].map((key) => ({ key, label: key, score: 94 })),
            },
            summary: 'Проверено',
            improvements: [],
            patchPlan: [],
          })
    const meta = { id: 'fixture-' + letter, model: 'fixture-model', created: 1, service_tier: 'priority' }
    if (data.stream)
      await route.fulfill({
        contentType: 'text/event-stream',
        body:
          [
            {
              ...meta,
              object: 'chat.completion.chunk',
              choices: [{ index: 0, delta: { role: 'assistant', content: result }, finish_reason: null }],
            },
            {
              ...meta,
              object: 'chat.completion.chunk',
              choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
            },
          ]
            .map((chunk) => 'data: ' + JSON.stringify(chunk) + '\n\n')
            .join('') + 'data: [DONE]\n\n',
      })
    else
      await route.fulfill({
        json: {
          ...meta,
          object: 'chat.completion',
          choices: [{ index: 0, message: { role: 'assistant', content: result }, finish_reason: 'stop' }],
        },
      })
  })
  const a = await context.newPage(),
    b = await context.newPage()
  try {
    for (const [page, letter] of [
      [a, 'A'],
      [b, 'B'],
    ] as const) {
      await page.goto(origin + '/#/basic/user')
      await expect(selected(page)).toBeVisible()
      if (letter === 'A') {
        await page
          .getByTestId('workspace')
          .locator('.optimization-controls__field')
          .nth(1)
          .locator('.n-select')
          .click()
        await page
          .locator('.n-base-select-menu:visible')
          .getByText('Профессиональная 90+ бальная оптимизация', { exact: true })
          .click()
      }
      await draft(page, 'План для ' + letter)
      await page.getByTestId('basic-user-optimize-button').click()
      await expect.poll(() => pending.has(letter)).toBe(true)
    }
    pending.get('B')!()
    await expect(b.getByTestId('score-badge-prompt-only').getByTestId('score-value')).toHaveText('94')
    await expect(a.getByTestId('score-badge-prompt-only').getByTestId('score-value')).toHaveCount(0)
    await b.getByTestId('header-logs').click()
    await expect(b.getByTestId('api-activity-journal')).toBeVisible()
    await expect(b.getByTestId('actual-service-tier').first()).toContainText('priority')
    await b.keyboard.press('Escape')
    pending.get('A')!()
    await expect(a.getByTestId('score-badge-prompt-only').getByTestId('score-value')).toHaveText('94')
    expect(seen).toEqual(['A:optimize', 'B:optimize', 'B:evaluate', 'A:evaluate'])
    for (const [page, letter] of [
      [a, 'A'],
      [b, 'B'],
    ] as const) {
      const id = await page.evaluate(() => sessionStorage.getItem('po:server-workspace'))
      await expect
        .poll(async () =>
          JSON.stringify(
            await (await page.request.get(origin + '/api/workspaces/' + id, { headers: client })).json(),
          ),
        )
        .toContain('План для ' + letter + ': проверь формат.')
    }
    hold = false
    const to = async (page: Page, name: string) => {
      await strip(page).getByRole('button', { name, exact: true }).click()
      await expect(selected(page)).toHaveText(name)
    }
    // Same named session, same optimizer run and measured score after a round-trip.
    await to(a, 'Сессия 2')
    await to(a, 'Сессия 1')
    await expect(a.getByTestId('score-badge-prompt-only').getByTestId('score-value')).toHaveText('94')
    await expect(a.getByTestId('basic-user-quality-review')).toContainText('94')
    // A real source editor edit; this is the same transaction history used by diagnostic replacements.
    const source = () =>
      b.getByTestId('basic-user-output').locator('textarea:visible,[contenteditable="true"]:visible').first()
    const sourceTab = b.getByTestId('basic-user-output-view-source')
    await sourceTab.click()
    const before = 'План для B: проверь формат.',
      after = before + ' Уточни срок.'
    await source().fill(after)
    await to(b, 'Сессия 1')
    await to(b, 'Сессия 2')
    await sourceTab.click()
    await expect(source()).toHaveValue(after)
    await source().press('Control+z')
    await expect(source()).toHaveValue(before)
    await source().press('Control+y')
    await expect(source()).toHaveValue(after)
    // Four parallel candidates and their replay pointer belong to B; A cannot inherit them.
    await b.getByTestId('parallel-professional-open').click()
    await b.getByTestId('parallel-professional-run').click()
    await expect(b.getByTestId('parallel-professional-best')).toContainText('94/100')
    await expect(b.getByTestId('parallel-professional-best')).toBeEnabled()
    await b.getByTestId('parallel-professional-panel').locator('.n-card-header__close').click()
    await to(b, 'Сессия 1')
    await b.getByTestId('parallel-professional-open').click()
    await expect(b.getByTestId('parallel-professional-best')).toHaveCount(0)
    await b.getByTestId('parallel-professional-panel').locator('.n-card-header__close').click()
    await to(b, 'Сессия 2')
    const requestCount = seen.length
    await b.getByTestId('parallel-professional-open').click()
    await expect(b.getByTestId('parallel-professional-best')).toContainText('94/100')
    expect(seen).toHaveLength(requestCount)
  } finally {
    for (const unblock of pending.values()) unblock()
  }
})

test('all nine modes retain a strip above the editor without horizontal session scrolling', async ({
  page,
  context,
}) => {
  test.setTimeout(100_000)
  await context.route(
    (url) => url.origin !== origin,
    (route) => route.abort(),
  )
  const paths = [
    'basic/user',
    'basic/system',
    'pro/variable',
    'pro/multi',
    'image/text2image',
    'image/image2image',
    'image/multiimage',
    'video/create',
    'arena',
  ]
  for (const path of paths) {
    await page.goto(origin + '/#/' + path)
    await expect(strip(page)).toBeVisible()
    const workspace = page
      .locator('[data-testid="workspace"],[data-testid="video-workspace"],[data-testid="arena-workspace"]')
      .first()
    await expect(workspace).toBeVisible()
    for (const width of [2560, 1440, 768, 390, 320]) {
      await page.setViewportSize({
        width,
        height: width === 2560 ? 1279 : 900,
      })
      await expectCompactStrip(page, true)
      expect(
        await strip(page).evaluate((el) => ({
          wrap: getComputedStyle(el).flexWrap,
          direction: getComputedStyle(el).flexDirection,
        })),
      ).toEqual({ wrap: 'wrap', direction: 'row' })
      const row = await strip(page).boundingBox(),
        body = await workspace.boundingBox()
      expect(row!.y + row!.height).toBeLessThanOrEqual(body!.y + 2)
      expect(body!.y - (row!.y + row!.height)).toBeLessThanOrEqual(24)
    }
  }
})

test('numbered session pills occupy every row from the physical left edge in all workspace modes', async ({
  page,
  context,
}) => {
  test.setTimeout(100_000)
  await context.route(
    (url) => url.origin !== origin,
    (route) => route.abort(),
  )
  await page.goto(origin + '/#/basic/user')
  await expect(selected(page)).toHaveText('Сессия 1')
  // Six numbered rows through the real fixture HTTP API, not an injected DOM.
  for (let i = 2; i <= 6; i++) {
    const request = await page.request.post(origin + '/api/workspaces', {
      headers: client,
      data: { id: await page.evaluate(() => crypto.randomUUID()) },
    })
    expect(request.ok()).toBe(true)
  }
  await page.reload()
  const pills = strip(page).locator('.session-pill')
  await expect(pills).toHaveCount(6)
  const names = Array.from({ length: 6 }, (_v, i) => `Сессия ${i + 1}`)
  await expect(pills.locator('.label')).toHaveText(names)
  for (const path of [
    'basic/user',
    'basic/system',
    'pro/variable',
    'pro/multi',
    'image/text2image',
    'image/image2image',
    'image/multiimage',
    'video/create',
    'arena',
  ]) {
    await page.goto(origin + '/#/' + path)
    await expect(pills.locator('.label')).toHaveText(names)
    for (const width of [2560, 1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: width === 2560 ? 1279 : 900 })
      await expectCompactStrip(page, width >= 1440)
      const geometry = await strip(page).evaluate((nav) => {
        const box = nav.getBoundingClientRect()
        const leftEdge = box.left + Number.parseFloat(getComputedStyle(nav).paddingLeft)
        const nodes = Array.from(nav.querySelectorAll('.session-pill, .session-add'))
        const boxes = nodes.map((node) => {
          const rect = node.getBoundingClientRect()
          return { left: rect.left, right: rect.right, midY: (rect.top + rect.bottom) / 2 }
        })
        let lines = 0
        const valid = boxes.every((rect, index) => {
          const previous = boxes[index - 1]
          if (!previous || rect.midY > previous.midY + 10) {
            lines++
            return Math.abs(rect.left - leftEdge) <= 1
          }
          return Math.abs(rect.midY - previous.midY) <= 2 && rect.left >= previous.right - 1
        })
        return {
          valid,
          lines,
          count: nodes.length,
          noHorizontalScroll: nav.scrollWidth <= nav.clientWidth + 1,
        }
      })
      expect(geometry.valid, `${path} @ ${width}px: ${JSON.stringify(geometry)}`).toBe(true)
      expect(geometry.count).toBe(7)
      expect(geometry.noHorizontalScroll).toBe(true)
      if (width <= 390) expect(geometry.lines).toBeGreaterThan(1)
    }
  }
})

test('the selected pill uses theme tokens and the pencil fill stays white through interaction states', async ({
  page,
  context,
}) => {
  test.setTimeout(60_000)
  await context.route(
    (url) => url.origin !== origin,
    (route) => route.abort(),
  )
  await page.goto(origin + '/#/basic/user')
  await expect(selected(page)).toHaveText('Сессия 1')
  const request = await page.request.post(origin + '/api/workspaces', {
    headers: client,
    data: { id: await page.evaluate(() => crypto.randomUUID()) },
  })
  expect(request.ok()).toBe(true)
  await page.reload()
  const active = strip(page).locator('.session-pill.active')
  const inactive = strip(page).locator('.session-pill:not(.active)')
  await expect(active.locator('.label')).toHaveText('Сессия 1')
  await expect(inactive.locator('.label')).toHaveText('Сессия 2')
  const paint = async () =>
    active.evaluate((pill) => {
      const label = pill.querySelector('.label')!
      const reference = document.createElement('span')
      reference.style.backgroundColor = 'var(--ui-primary)'
      reference.style.borderColor = 'var(--ui-primary-border)'
      reference.style.color = 'var(--ui-primary-fg)'
      reference.style.borderRadius = 'var(--ui-radius-pill)'
      reference.style.fontSize = 'var(--ui-text-sm)'
      pill.append(reference)
      const expected = getComputedStyle(reference)
      const actual = getComputedStyle(pill)
      const style = getComputedStyle(label)
      const matched =
        actual.backgroundColor === expected.backgroundColor &&
        actual.borderTopColor === expected.borderTopColor &&
        style.color === expected.color &&
        actual.borderTopLeftRadius === expected.borderTopLeftRadius &&
        style.fontSize === expected.fontSize &&
        style.fontWeight === '600'
      reference.remove()
      return matched
    })
  const pencilPaint = (button: ReturnType<Page['locator']>) =>
    button.evaluate((el) => {
      const svg = el.querySelector('svg')!
      return {
        fill: getComputedStyle(svg).fill,
        pathsWhite: [...svg.querySelectorAll('path')].every(
          (path) => getComputedStyle(path).fill === 'rgb(255, 255, 255)',
        ),
        stroke: getComputedStyle(svg).stroke,
        opacity: getComputedStyle(el).opacity,
      }
    })
  for (const [themeId, label] of [
    ['dark', 'Тёмная'],
    ['light', 'Светлая'],
  ] as const) {
    if ((await page.locator('html').getAttribute('data-ui-theme')) !== themeId) {
      await page.locator('.theme-toggle').click()
      await page.locator('.n-dropdown-option').filter({ hasText: label }).click()
      await expect(page.locator('html')).toHaveAttribute('data-ui-theme', themeId)
    }
    await expect.poll(paint).toBe(true)
    const a = active.getByRole('button', { name: /Переименовать/ })
    const b = inactive.getByRole('button', { name: /Переименовать/ })
    const neutral = await pencilPaint(b)
    expect(neutral).toMatchObject({ fill: 'rgb(255, 255, 255)', pathsWhite: true, opacity: '1' })
    expect(await pencilPaint(a)).toEqual(neutral)
    for (const button of [a, b]) {
      await button.hover()
      expect(await pencilPaint(button)).toEqual(neutral)
      await button.locator('xpath=preceding-sibling::button[1]').focus()
      await page.keyboard.press('Tab')
      await expect(button).toBeFocused()
      expect(await pencilPaint(button)).toEqual(neutral)
      const outline = await button.evaluate((el) => getComputedStyle(el).outlineStyle)
      expect(outline).toBe('solid')
    }
    // The real close-confirmation request briefly disables all buttons. Verify
    // both active and inactive pencil paint during that actual busy state.
    let unblock!: () => void
    const pending = new Promise<void>((done) => {
      unblock = done
    })
    const catalogUrl = origin + '/api/workspaces'
    const holdCatalog = async (route: import('@playwright/test').Route) => {
      if (route.request().method() === 'GET') await pending
      await route.continue()
    }
    await page.route(catalogUrl, holdCatalog)
    try {
      await inactive.getByRole('button', { name: /Закрыть сессию/ }).click()
      await expect(a).toBeDisabled()
      await expect(b).toBeDisabled()
      expect(await pencilPaint(a)).toEqual(neutral)
      expect(await pencilPaint(b)).toEqual(neutral)
    } finally {
      unblock()
    }
    await page.getByRole('dialog').getByRole('button', { name: 'Отмена', exact: true }).click()
    await page.unroute(catalogUrl, holdCatalog)
  }
  await inactive.locator('.label').focus()
  await page.keyboard.press('Enter')
  await expect(selected(page)).toHaveText('Сессия 2')
  await expect.poll(paint).toBe(true)
})
