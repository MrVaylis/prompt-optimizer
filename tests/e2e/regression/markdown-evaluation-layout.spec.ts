import { test, expect } from '@playwright/test'

test.describe.configure({ timeout: 60000 })
test.use({ viewport: { width: 1440, height: 1000 } })

test('workspace preview preserves lines and the wider evaluation sidebar keeps a responsive localized footer', async ({
  page,
}) => {
  const prompt =
    'Первая строка\nВторая строка  \nТретья строка\n\n\n# Отчёт\n\n- Пункт списка\n  Продолжение пункта\n\n```text\nfirst\n\n  second\n```\n\n| A | B |\n|---|---|\n| 1 | 2 |'
  await page.goto('/#/basic/user')
  await expect(page.getByTestId('workspace')).toBeVisible({ timeout: 25000 })
  await page.evaluate(async (content) => {
    const app = (document.querySelector('#app') as any).__vue_app__
    const session = app.config.globalProperties.$pinia._s.get('basicUserSession')
    session.updatePrompt('Synthetic source for preview')
    session.updateOptimizedResult({ optimizedPrompt: content, reasoning: '', chainId: '', versionId: '' })
    await session.saveSession()
  }, prompt)
  await page.reload()
  const output = page.getByTestId('basic-user-output')
  await expect(output).toBeVisible()
  await output.getByTestId('output-view-preview').click()
  const rendered = output.locator('.markdown-content')
  await expect(rendered.locator('p').first()).toBeVisible()
  await expect(rendered.locator('p').first().locator('br')).toHaveCount(2)
  await expect(rendered.locator('li').first().locator('br')).toHaveCount(1)
  await expect(rendered.locator('.markdown-blank-gap')).toBeVisible()
  expect(await rendered.locator('pre code').textContent()).toBe('first\n\n  second\n')
  await expect(rendered.locator('table tbody td')).toHaveText(['1', '2'])
  const linePositions = await rendered
    .locator('p')
    .first()
    .evaluate((element) => {
      return Array.from(element.childNodes)
        .filter((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim())
        .map((node) => {
          const range = document.createRange()
          range.selectNodeContents(node)
          return range.getBoundingClientRect().top
        })
    })
  expect(linePositions).toHaveLength(3)
  expect(linePositions[1]).toBeGreaterThan(linePositions[0]!)
  expect(linePositions[2]).toBeGreaterThan(linePositions[1]!)
  expect(
    await page.evaluate(
      () =>
        (document.querySelector('#app') as any).__vue_app__.config.globalProperties.$pinia._s.get(
          'basicUserSession',
        ).optimizedPrompt,
    ),
  ).toBe(prompt)

  // Deterministic UI evaluation fixture: no model calls or credentials.
  await page.evaluate(() => {
    const root = document.querySelector('[data-testid="workspace"]') as any
    let provides = root.__vueParentComponent.provides
    let evaluation: any
    while (provides && !evaluation) {
      evaluation = Object.getOwnPropertySymbols(provides)
        .map((key) => provides[key])
        .find((value) => value?.state?.['prompt-only'] && value.showDetail)
      provides = Object.getPrototypeOf(provides)
    }
    if (!evaluation) throw new Error('Evaluation state not found')
    evaluation.state['prompt-only'].result = {
      type: 'prompt-only',
      score: { overall: 75, dimensions: [{ key: 'goal', label: 'Goal', score: 75 }] },
      summary: 'Synthetic evaluation',
      improvements: [],
      patchPlan: [],
    }
    evaluation.showDetail('prompt-only')
  })
  const drawer = page.getByTestId('evaluation-panel-drawer')
  const footer = drawer.getByTestId('evaluation-panel-footer')
  const controls = footer.locator('.evaluation-footer-action')
  await expect(footer).toBeVisible()
  await expect(controls).toHaveCount(4)
  const measure = () =>
    controls.evaluateAll((elements) =>
      elements.map((element) => {
        const r = element.getBoundingClientRect()
        return { top: r.top, left: r.left, right: r.right, classes: element.className }
      }),
    )
  const desktop = await measure()
  expect(Math.max(...desktop.map((x) => x.top)) - Math.min(...desktop.map((x) => x.top))).toBeLessThan(3)
  await expect.poll(async () => Math.round((await drawer.boundingBox())!.width)).toBe(840)
  await footer.locator('.evaluation-footer-rewrite').hover()
  await expect(
    page.getByText('Это не сравнительная оценка. Используйте её результаты для обычной переработки промпта.'),
  ).toBeVisible()
  await page.mouse.move(10, 10)

  for (const width of [620, 390, 320]) {
    await page.setViewportSize({ width, height: 850 })
    await expect.poll(async () => Math.round((await drawer.boundingBox())!.width)).toBe(width)
    await expect
      .poll(async () => {
        const boxes = await measure()
        return new Set(boxes.map((box) => Math.round(box.top))).size
      })
      .toBe(2)
    const boxes = await measure()
    const first = boxes.filter((box) => /evaluation-footer-(clear|close)/.test(box.classes))
    const second = boxes.filter((box) => /evaluation-footer-(rewrite|evaluate)/.test(box.classes))
    expect(Math.max(...first.map((x) => x.top))).toBeLessThan(Math.min(...second.map((x) => x.top)))
    expect(boxes.every((box) => box.left >= 0 && box.right <= width + 1)).toBe(true)
    expect(await footer.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true)
  }
})

test('workspace preview shows nested list markers despite the CSS reset', async ({ page }) => {
  const prompt = [
    '9. First numbered item',
    '10. Second numbered item',
    '    - Nested bullet',
    '      - Deeper bullet',
    '',
    '- First bullet',
    '- Second bullet',
    '',
    'a) Literal letter marker',
    'b) Another letter marker',
  ].join('\n')
  await page.goto('/#/basic/user')
  await expect(page.getByTestId('workspace')).toBeVisible({ timeout: 25000 })
  await page.evaluate(async (content) => {
    const app = (document.querySelector('#app') as any).__vue_app__
    const session = app.config.globalProperties.$pinia._s.get('basicUserSession')
    session.updatePrompt('Synthetic source for list preview')
    session.updateOptimizedResult({ optimizedPrompt: content, reasoning: '', chainId: '', versionId: '' })
    await session.saveSession()
  }, prompt)
  await page.reload()
  const output = page.getByTestId('basic-user-output')
  await output.getByTestId('output-view-preview').click()
  const rendered = output.locator('.markdown-content')
  await expect(rendered.locator('ol')).toHaveAttribute('start', '9')
  await expect(rendered.locator('ol > li')).toHaveCount(2)
  await expect(rendered.locator('ol > li > ul > li > ul > li')).toHaveText('Deeper bullet')
  await expect(rendered).toContainText('a) Literal letter marker')
  await expect(rendered).toContainText('b) Another letter marker')
  for (const width of [1440, 430, 320]) {
    await page.setViewportSize({ width, height: 900 })
    const markers = await rendered.locator('li').evaluateAll((items) =>
      items.map((item) => ({
        display: getComputedStyle(item).display,
        type: getComputedStyle(item).listStyleType,
        position: getComputedStyle(item).listStylePosition,
        markerColor: getComputedStyle(item, '::marker').color,
        textColor: getComputedStyle(item).color,
      })),
    )
    expect(markers.map((marker) => marker.type)).toEqual([
      'decimal', 'decimal', 'disc', 'circle', 'disc', 'disc',
    ])
    expect(markers.every((marker) =>
      marker.display === 'list-item' &&
      marker.position === 'outside' &&
      marker.markerColor === marker.textColor,
    )).toBe(true)
    expect(await rendered.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  await output.getByTestId('basic-user-output-view-source').click()
  await expect(output).toContainText('9. First numbered item')
})
