import { test, expect, type Page, type FrameLocator } from '@playwright/test'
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
  // Match production framing/access restrictions; never relax CSP to mount session editors.
  app.use((_req, res, next) => {
    res.setHeader('X-Frame-Options', 'SAMEORIGIN')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self' https: http: data: blob: 'unsafe-inline'; connect-src 'self' https: http: ws: wss:",
    )
    next()
  })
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

const activeEditorFrame = 'iframe[data-active-workspace="true"]'
type EditorSurface = Page | FrameLocator
const workspaceScore = (surface: EditorSurface) =>
  surface.locator('.evaluation-entry').getByTestId('score-badge-prompt-only').getByTestId('score-value')
async function editor(page: Page): Promise<EditorSurface> {
  // All interactions go through the visible UI; inactive/parked editors are never selected.
  await page.waitForFunction(() => {
    const frame = document.querySelector<HTMLIFrameElement>('iframe[data-active-workspace="true"]')
    return !(frame?.contentDocument ?? document).querySelector('.session-add:disabled')
  })
  return (await page.locator(activeEditorFrame).count()) ? page.frameLocator(activeEditorFrame) : page
}
const strip = (p: EditorSurface) => p.getByTestId('workspace-sessions')
const selected = (p: EditorSurface) => strip(p).locator('button[aria-current="page"]')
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
const input = (p: EditorSurface) =>
  p.getByTestId('basic-user-input').locator('textarea:visible,[contenteditable="true"]:visible').first()
async function draft(p: Page, text: string) {
  const field = input(await editor(p))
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
  return input(await editor(p)).evaluate((e) => (e as HTMLTextAreaElement).value ?? e.textContent ?? '')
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
  const closeConfirmation = dialog.getByRole('button', { name: 'Закрыть сессию', exact: true })
  await expect(closeConfirmation).toHaveClass(/n-button--error-type/)
  await expect.poll(async () => {
    const iconColor = await dialog.locator('.n-dialog__icon').evaluate((el) => getComputedStyle(el).color)
    const buttonColor = await closeConfirmation.evaluate((el) => getComputedStyle(el).backgroundColor)
    return iconColor === buttonColor
  }).toBe(true)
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
  await expect(selected(await editor(b))).toHaveText('Сессия 2')
  await strip(await editor(b))
    .getByRole('button', { name: 'Сессия 1', exact: true })
    .click()
  await expect(selected(await editor(b))).toHaveText('Сессия 1')
  await expect.poll(() => value(b)).toContain('До параллельной правки')
  await draft(a, 'Первая независимая версия')
  await draft(b, 'Вторая независимая версия')
  await expect(selected(await editor(b))).toHaveText('Сессия 3')
  expect(await value(a)).toContain('Первая независимая версия')
  await a.reload()
  await expect.poll(() => value(a)).toContain('Первая независимая версия')
  await b.reload()
  await expect.poll(() => value(b)).toContain('Вторая независимая версия')
})

async function delayedModel(
  context: import('@playwright/test').BrowserContext,
  holdStage: 'optimize' | 'evaluate' = 'optimize',
) {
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
    seen: string[] = [],
    sourceSeen: string[] = []
  const state = { hold: true }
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
    const target = user.match(/^\s*"workspacePrompt":\s*("(?:\\.|[^"\\])*")\s*,?$/mu)?.[1]
    const sourceLane = stage === 'evaluate' && target && JSON.parse(target) === 'План для ' + letter
    if (sourceLane) sourceSeen.push(letter)
    else seen.push(letter + ':' + stage)
    if (!sourceLane && stage === holdStage && state.hold) await new Promise<void>((done) => pending.set(letter, done))
    const score = sourceLane ? 63 : 94
    const result =
      stage === 'optimize'
        ? 'План для ' + letter + ': проверь формат.'
        : JSON.stringify({
            score: {
              overall: score,
              dimensions: [
                'goalClarity',
                'instructionCompleteness',
                'structuralExecutability',
                'ambiguityControl',
                'robustness',
              ].map((key) => ({ key, label: key, score })),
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
  return { pending, seen, sourceSeen, state }
}

test('parallel model requests in distinct tabs keep their own output, analysis and Logs', async ({
  context,
}) => {
  test.setTimeout(75000)
  const { pending, seen, sourceSeen, state } = await delayedModel(context)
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
    await expect(workspaceScore(b)).toHaveText('94')
    await expect(workspaceScore(a)).toHaveCount(0)
    await b.getByTestId('header-logs').click()
    await expect(b.getByTestId('api-activity-journal')).toBeVisible()
    await expect(b.getByTestId('actual-service-tier').first()).toContainText('priority')
    await b.keyboard.press('Escape')
    pending.get('A')!()
    await expect(workspaceScore(a)).toHaveText('94')
    expect(seen).toEqual(['A:optimize', 'B:optimize', 'B:evaluate', 'A:evaluate'])
    expect([...sourceSeen].sort()).toEqual(['A', 'B'])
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
    state.hold = false
    const to = async (page: Page, name: string) => {
      await strip(await editor(page))
        .getByRole('button', { name, exact: true })
        .click()
      await expect(selected(await editor(page))).toHaveText(name)
    }
    // Same named session, same optimizer run and measured score after a round-trip.
    await to(a, 'Сессия 2')
    await to(a, 'Сессия 1')
    await expect(workspaceScore(a)).toHaveText('94')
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
    await (await editor(b)).getByTestId('parallel-professional-open').click()
    await (await editor(b)).getByTestId('parallel-professional-run').click()
    await expect((await editor(b)).getByTestId('parallel-score-A')).toHaveText('94')
    await expect((await editor(b)).getByTestId('parallel-professional-best')).toBeEnabled()
    await (await editor(b))
      .getByTestId('parallel-professional-panel')
      .locator('.n-card-header__close')
      .click()
    await to(b, 'Сессия 1')
    await (await editor(b)).getByTestId('parallel-professional-open').click()
    await expect((await editor(b)).getByTestId('parallel-professional-best')).toHaveCount(0)
    await (await editor(b))
      .getByTestId('parallel-professional-panel')
      .locator('.n-card-header__close')
      .click()
    await to(b, 'Сессия 2')
    const requestCount = seen.length
    await (await editor(b)).getByTestId('parallel-professional-open').click()
    await expect((await editor(b)).getByTestId('parallel-score-A')).toHaveText('94')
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
      // Both the session strip and workspace respond asynchronously to ResizeObserver.
      // Wait for their joint layout, without relaxing either geometric bound.
      await expect.poll(async () => {
        const row = await strip(page).boundingBox(), body = await workspace.boundingBox()
        if (!row || !body) return false
        const gap = body.y - (row.y + row.height)
        return gap >= -2 && gap <= 24
      }, { message: `${path} at ${width}px: session strip must remain above workspace` }).toBe(true)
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
  const paintActive = async (active: ReturnType<Page['locator']>) =>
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
    await expect.poll(() => paintActive(active)).toBe(true)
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
  await expect(selected(await editor(page))).toHaveText('Сессия 2')
  const awaitedSurface = await editor(page)
  await expect.poll(() => paintActive(strip(awaitedSurface).locator('.session-pill.active'))).toBe(true)
})

test('one tab keeps overlapping sessions isolated; switches never navigate the top document', async ({
  page,
  context,
}) => {
  test.setTimeout(120_000)
  const { pending, seen } = await delayedModel(context)
  await page.goto(origin + '/#/basic/user')
  try {
    await expect(selected(page)).toHaveText('Сессия 1')
    const stamp = await page.evaluate(() => performance.timeOrigin)
    const go = async (label: string, add = false) => {
      const current = strip(await editor(page))
      if (add) await current.locator('.session-add').click()
      else await current.getByRole('button', { name: label, exact: true }).click()
      await expect.poll(async () => selected(await editor(page)).innerText()).toBe(label)
    }
    const start = async (letter: string) => {
      await draft(page, 'План для ' + letter)
      await (await editor(page)).getByTestId('basic-user-optimize-button').click()
      await expect.poll(() => pending.has(letter)).toBe(true)
      return page.evaluate(() => sessionStorage.getItem('po:server-workspace'))
    }
    const saved = async (id: string | null) =>
      JSON.stringify(
        await (await page.request.get(origin + '/api/workspaces/' + id, { headers: client })).json(),
      )
    const a = await start('A')
    await go('Сессия 2', true)
    const b = await start('B')
    expect(b).not.toBe(a)
    for (const id of [1, 2]) {
      const current = await editor(page)
      await strip(current)
        .getByRole('button', { name: 'Закрыть сессию: Сессия ' + id })
        .click()
      await expect(current.getByRole('dialog')).toHaveCount(0)
    }
    pending.get('B')!()
    const badge = async () =>
      workspaceScore(await editor(page))
    await expect(await badge()).toHaveText('94')
    await expect.poll(() => saved(b)).toContain('План для B: проверь формат.')
    await expect.poll(() => saved(a)).not.toContain('План для B')
    pending.get('A')!()
    await expect.poll(() => saved(a)).toContain('План для A: проверь формат.')
    await expect.poll(() => saved(b)).not.toContain('План для A')
    await go('Сессия 1')
    await expect(await badge()).toHaveText('94')
    const current = await editor(page)
    await current.getByTestId('header-history').click()
    await expect(current.getByText('План для B', { exact: false }).first()).toBeVisible()
    await page.keyboard.press('Escape')
    const elapsed: number[] = []
    for (let n = 0; n < 20; n++) {
      const before = performance.now()
      await go('Сессия ' + (n % 2 === 0 ? 2 : 1))
      elapsed.push(performance.now() - before)
    }
    elapsed.sort((a, b) => a - b)
    console.log(
      'Warm same-document switch, real click → active label (20):',
      JSON.stringify({
        p50Ms: Math.round(elapsed[9]!),
        p95Ms: Math.round(elapsed[18]!),
      }),
    )
    expect(await page.evaluate(() => performance.timeOrigin)).toBe(stamp)
    expect(seen.sort()).toEqual(['A:evaluate', 'A:optimize', 'B:evaluate', 'B:optimize'])
    await page.reload()
    await expect(selected(page)).toHaveText('Сессия 1')
    await expect(await badge()).toHaveText('94')
    await expect.poll(() => value(page)).toContain('План для A')
    await go('Сессия 2')
    await expect.poll(() => value(page)).toContain('План для B')
    await expect(await badge()).toHaveText('94')
  } finally {
    for (const unblock of pending.values()) unblock()
  }
})

test('opening failure never deletes the selected draft; idle and closed editor contexts are released', async ({
  context,
  page,
}) => {
  test.setTimeout(75_000)
  await context.route(
    (url) => url.origin !== origin,
    (r) => r.abort(),
  )
  await page.goto(origin + '/#/basic/user')
  await expect(selected(page)).toHaveText('Сессия 1')
  await draft(page, 'Сохранить до успешного открытия')
  const other = await page.request.post(origin + '/api/workspaces', {
    headers: client,
    data: { id: await page.evaluate(() => crypto.randomUUID()) },
  })
  const { id } = await other.json()
  await page.reload()
  await expect(strip(page).locator('.session-pill')).toHaveCount(2)
  const sheetUrl = origin + '/api/workspaces/' + id
  await page.route(sheetUrl, (r) => r.fulfill({ status: 503, json: { error: 'temporarily unavailable' } }))
  await strip(page).getByRole('button', { name: 'Закрыть сессию: Сессия 1' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Закрыть сессию', exact: true }).click()
  await expect(strip(page).locator('.session-add')).toBeEnabled()
  await expect(selected(page)).toHaveText('Сессия 1')
  await expect(strip(page).locator('.session-pill')).toHaveCount(2)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await input(page).click()
  await draft(page, 'Редактор остаётся доступен')
  await page.unroute(sheetUrl)
  await strip(page).getByRole('button', { name: 'Закрыть сессию: Сессия 1' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Закрыть сессию', exact: true }).click()
  await expect.poll(async () => selected(await editor(page)).innerText()).toBe('Сессия 2')
  await expect
    .poll(async () =>
      strip(await editor(page))
        .locator('.session-pill')
        .count(),
    )
    .toBe(1)
  await expect(page.locator('.web-workspace [data-testid="workspace-sessions"]')).toHaveCount(0)
  for (let i = 3; i <= 7; i++) {
    await strip(await editor(page))
      .locator('.session-add')
      .click()
    await expect.poll(async () => selected(await editor(page)).innerText()).toBe('Сессия ' + i)
  }
  await expect.poll(() => page.locator('iframe.session-editor').count()).toBeLessThanOrEqual(2)
  await expect
    .poll(async () =>
      strip(await editor(page))
        .locator('.session-pill')
        .count(),
    )
    .toBe(6)
})

test('theme and auto-analysis settings stay browser-wide between mounted editors', async ({
  context,
  page,
}) => {
  await context.route(
    (url) => url.origin !== origin,
    (r) => r.abort(),
  )
  await page.goto(origin + '/#/basic/user')
  await expect(selected(page)).toHaveText('Сессия 1')
  await strip(page).locator('.session-add').click()
  await expect.poll(async () => selected(await editor(page)).innerText()).toBe('Сессия 2')
  const b = await editor(page)
  const theme = (await b.locator('html').getAttribute('data-ui-theme')) === 'dark' ? 'light' : 'dark'
  await b.locator('.theme-toggle').click()
  await b
    .locator('.n-dropdown-option')
    .filter({ hasText: theme === 'dark' ? 'Тёмная' : 'Светлая' })
    .click()
  await expect(b.locator('html')).toHaveAttribute('data-ui-theme', theme)
  await b.getByTestId('header-tools-menu-trigger').click()
  await b.getByTestId('header-settings').click()
  const toggle = b.getByTestId('auto-analyze-setting')
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await page.keyboard.press('Escape')
  await strip(b).getByRole('button', { name: 'Сессия 1', exact: true }).click()
  await expect(selected(page)).toHaveText('Сессия 1')
  await expect(page.locator('html')).toHaveAttribute('data-ui-theme', theme)
  await page.getByTestId('header-tools-menu-trigger').click()
  await page.getByTestId('header-settings').click()
  await expect(page.getByTestId('auto-analyze-setting')).toHaveAttribute('aria-checked', 'false')
})

test('an in-flight evaluation can finish after selecting a different empty session', async ({
  context,
  page,
}) => {
  const { pending, seen, sourceSeen } = await delayedModel(context, 'evaluate')
  await page.goto(origin + '/#/basic/user')
  try {
    await draft(page, 'План для A')
    await page.getByTestId('basic-user-optimize-button').click()
    await expect.poll(() => pending.has('A')).toBe(true)
    const stamp = await page.evaluate(() => performance.timeOrigin)
    await strip(page).locator('.session-add').click()
    await expect.poll(async () => selected(await editor(page)).innerText()).toBe('Сессия 2')
    const b = await editor(page)
    pending.get('A')!()
    await expect(workspaceScore(page)).toHaveText('94')
    await expect(workspaceScore(b)).toHaveCount(0)
    expect(await value(page)).toBe('')
    await strip(b).getByRole('button', { name: 'Сессия 1', exact: true }).click()
    await expect(selected(page)).toHaveText('Сессия 1')
    await expect(workspaceScore(page)).toBeVisible()
    expect(await page.evaluate(() => performance.timeOrigin)).toBe(stamp)
    expect(seen).toEqual(['A:optimize', 'A:evaluate'])
    expect(sourceSeen).toEqual(['A'])
  } finally {
    for (const unblock of pending.values()) unblock()
  }
})

/** Prepare only the synthetic legacy locale records in the isolated browser profile. */
async function seedLegacyLocale(page: Page, keys: { preferred: string; snapshot: string }) {
  await page.context().route(origin + '/__locale-fixture', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Locale fixture</title>' }),
  )
  await page.goto(origin + '/__locale-fixture')
  await page.evaluate(async ({ preferred, snapshot }) => {
    await new Promise<void>((resolve, reject) => {
      // Dexie schema version 1 corresponds to native IndexedDB version 10.
      const request = indexedDB.open('PromptOptimizerDB', 10)
      request.onupgradeneeded = () => {
        const table = request.result.createObjectStore('storage', { keyPath: 'key' })
        table.createIndex('value', 'value')
        table.createIndex('timestamp', 'timestamp')
      }
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const db = request.result
        const transaction = db.transaction('storage', 'readwrite')
        const table = transaction.objectStore('storage')
        const timestamp = Date.now()
        table.put({
          key: 'pref:app:settings:ui:preferred-language',
          value: JSON.stringify(preferred),
          timestamp,
        })
        table.put({
          key: 'pref:global-settings/v1',
          value: JSON.stringify(JSON.stringify({ preferredLanguage: snapshot })),
          timestamp,
        })
        transaction.oncomplete = () => {
          db.close()
          resolve()
        }
        transaction.onerror = () => reject(transaction.error)
      }
    })
  }, keys)
}

async function readLegacyLocale(page: Page) {
  return page.evaluate(async () => {
    return new Promise<{ preferred: string; snapshot: string }>((resolve, reject) => {
      const request = indexedDB.open('PromptOptimizerDB')
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const db = request.result
        const transaction = db.transaction('storage', 'readonly')
        const table = transaction.objectStore('storage')
        const preference = table.get('pref:app:settings:ui:preferred-language')
        const snapshot = table.get('pref:global-settings/v1')
        transaction.oncomplete = () => {
          db.close()
          resolve({
            preferred: JSON.parse(preference.result.value),
            snapshot: JSON.parse(JSON.parse(snapshot.result.value)).preferredLanguage,
          })
        }
        transaction.onerror = () => reject(transaction.error)
      }
    })
  })
}

test.describe('Russian default language across editor realms', () => {
  test.use({ locale: 'zh-CN' })

  for (const legacy of [
    null,
    { preferred: 'ru-RU', snapshot: 'zh-CN' },
    { preferred: 'zh-CN', snapshot: 'zh-TW' },
  ]) {
    test(`new tab starts Russian and shares manual changes only within the tab (${legacy ? JSON.stringify(legacy) : 'fresh'})`, async ({
      context,
      page,
    }) => {
      await context.route((url) => url.origin !== origin, (route) => route.abort())
      if (legacy) await seedLegacyLocale(page, legacy)
      await page.goto(origin + '/#/basic/user')
      expect(await page.evaluate(() => navigator.language)).toBe('zh-CN')
      await expect(selected(page)).toHaveText('Сессия 1')
      await expect(page.locator('html')).toHaveAttribute('lang', 'ru-RU')
      await expect(page.locator('.language-toggle')).toHaveAttribute('title', /Русский/)
      const stamp = await page.evaluate(() => performance.timeOrigin)
      await strip(page).locator('.session-add').click()
      await expect(page.locator(activeEditorFrame)).toHaveCount(1)
      const b = page.frameLocator(activeEditorFrame)
      await expect(selected(b)).toHaveText('Сессия 2')
      await expect(b.locator('html')).toHaveAttribute('lang', 'ru-RU')
      await expect(b.locator('.language-toggle')).toHaveAttribute('title', /Русский/)

      // A manual selection updates both visible and parked editors synchronously.
      await b.locator('.language-toggle').click()
      await b.locator('.n-dropdown-option').filter({ hasText: '简体中文' }).click()
      await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
      await expect(b.locator('html')).toHaveAttribute('lang', 'zh-CN')
      await strip(b).locator('.session-pill .label').first().click()
      await expect(page.locator(activeEditorFrame)).toHaveCount(0)
      await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
      await page.locator('.language-toggle').click()
      await page.locator('.n-dropdown-option').filter({ hasText: '繁體中文' }).click()
      await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW')
      await strip(page).locator('.session-pill .label').nth(1).click()
      await expect(page.locator(activeEditorFrame)).toHaveCount(1)
      await expect(page.frameLocator(activeEditorFrame).locator('html')).toHaveAttribute('lang', 'zh-TW')
      expect(await page.evaluate(() => performance.timeOrigin)).toBe(stamp)

      // Opening another top-level tab does not inherit or mutate this tab's language.
      const other = await context.newPage()
      await other.goto(origin + '/#/basic/user')
      await expect(other.locator('.language-toggle')).toHaveAttribute('title', /Русский/)
      await expect(other.locator('html')).toHaveAttribute('lang', 'ru-RU')
      await expect(page.frameLocator(activeEditorFrame).locator('html')).toHaveAttribute('lang', 'zh-TW')
      if (legacy) expect(await readLegacyLocale(other)).toEqual(legacy)
      await other.close()
      await page.reload()
      await expect(selected(page)).toHaveText('Сессия 2')
      await expect(page.locator('html')).toHaveAttribute('lang', 'ru-RU')
      if (legacy) expect(await readLegacyLocale(page)).toEqual(legacy)
    })
  }
})

test('new server sessions inherit the author role without losing explicit local model parameters', async ({ context }) => {
  await context.route((url) => url.origin !== origin, async (route) => {
    const url = new URL(route.request().url())
    if (url.hostname === 'api.openai.com' && route.request().method() === 'GET' && url.pathname === '/v1/models') {
      return route.fulfill({ json: { object: 'list', data: [{ id: 'gpt-5.6-terra', object: 'model' }] } })
    }
    await route.abort()
  })
  await context.route(origin + '/config.js', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: 'window.runtime_config={SERVER_WORKSPACES:true,VITE_OPENAI_API_KEY:"synthetic-role-test-only"}',
    }),
  )
  const page = await context.newPage()
  await page.goto(origin + '/#/basic/user')
  const original = await editor(page)
  const author = () => original.getByTestId('basic-user-model-select')
  await expect(author()).toContainText('GPT-5.6 Terra')
  await original.getByRole('button', { name: 'Подключения моделей' }).click()
  await original.getByText('Модели по функциям', { exact: true }).click()
  for (const [id, effort] of [
    ['function-basicAuthor', 'Средняя'],
    ['function-basicReviewer', 'Очень высокая'],
  ] as const) {
    const field = original.getByTestId(id)
    await field.click()
    const menu = original.locator('.text-model-menu:visible')
    await menu.getByRole('button', { name: 'GPT-5.6 Terra', exact: true }).click()
    await expect(menu).toBeHidden()
    await field.click()
    await menu.getByTestId('local-reasoning-select').click()
    await menu.locator('.n-base-select-option').getByText(effort, { exact: true }).click()
    await field.click()
    await expect(menu).toBeHidden()
    await expect(field).toContainText(effort)
  }
  await original.getByRole('button', { name: 'Закрыть', exact: true }).click()
  await expect(author()).not.toContainText('Средняя')
  await strip(original).getByRole('button', { name: 'Новая сессия' }).click()
  await expect.poll(async () => selected(await editor(page)).innerText()).toBe('Сессия 2')
  const active = await editor(page)
  await expect(active.getByTestId('basic-user-model-select')).toContainText('Средняя')
  await expect(active.getByTestId('basic-user-reviewer-select')).toContainText('Очень высокая')
  await active.getByRole('button', { name: 'Подключения моделей' }).click()
  await active.getByRole('button', { name: 'Закрыть', exact: true }).click()
  await expect(active.getByTestId('basic-user-model-select')).toContainText('Средняя')
  await page.reload()
  const restored = await editor(page)
  await expect(restored.getByTestId('basic-user-model-select')).toContainText('Средняя')
  await expect(restored.getByTestId('basic-user-reviewer-select')).toContainText('Очень высокая')
})

for (const mode of ['user', 'system'] as const) {
  test(`basic/${mode}: the pane separator is quiet at rest and usable by mouse and keyboard`, async ({
    page,
  }) => {
    await page.goto(origin + '/#/basic/' + mode)
    const split = page.locator(`.basic-${mode}-split`)
    const divider = split.getByRole('separator')
    const color = () => divider.evaluate((el) => getComputedStyle(el, '::before').backgroundColor)
    const clear = 'rgba(0, 0, 0, 0)'

    await expect(divider).toBeVisible()
    await page.mouse.move(0, 0)
    await expect.poll(color).toBe(clear)
    await divider.hover()
    await expect.poll(color).not.toBe(clear)
    await page.mouse.move(0, 0)
    await expect.poll(color).toBe(clear)
    await divider.focus()
    await page.keyboard.press('Home')
    await page.keyboard.press('ArrowRight')
    await expect(divider).toHaveAttribute('aria-valuenow', '26')
    await expect.poll(color).not.toBe(clear)

    const box = (await divider.boundingBox())!
    const width = (await split.boundingBox())!.width
    await page.mouse.move(box.x + box.width / 2, box.y + 20)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width / 2 + width * 0.1, box.y + 20)
    await page.mouse.up()
    await expect(divider).toHaveAttribute('aria-valuenow', '36')

    await page.setViewportSize({ width: 390, height: 844 })
    await expect(split).toBeVisible()
    await expect(divider).toHaveCount(0)
  })
}
