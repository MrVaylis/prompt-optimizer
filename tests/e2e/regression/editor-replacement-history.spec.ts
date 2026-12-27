import { test, expect } from '@playwright/test'

test.describe.configure({ timeout: 60000 })
test.use({ viewport: { width: 1440, height: 1000 } })

// Real workspace and visible controls; the only synthetic input is a deterministic
// evaluation response. No provider, credentials, or external traffic is required.
for (const [mode, route, storeKey, codeMirror] of [
  ['basic-user', 'basic/user', 'basicUserSession', false],
  ['pro-variable', 'pro/variable', 'proVariableSession', true],
] as const) {
  test(mode + ' replaces a patch, then undo/redo stays in the edited field', async ({ page }) => {
    const original = 'Original input that must not change.'
    const before = 'Keep this header\r\nred red\r\n**Report**\r\nunchanged facts'
    const after = before.replace('red red', 'blue blue')
    await page.goto('/#/' + route)
    await expect(page.getByTestId('workspace')).toBeVisible({ timeout: 25000 })
    await page.evaluate(
      async ({ storeKey, original, before }) => {
        const app = (document.querySelector('#app') as any).__vue_app__
        const session = app.config.globalProperties.$pinia._s.get(storeKey)
        session.updatePrompt(original)
        session.updateOptimizedResult({ optimizedPrompt: before, reasoning: '', chainId: '', versionId: '' })
        await session.saveSession()
      },
      { storeKey, original, before },
    )
    await page.reload()
    const output = page.getByTestId(mode + '-output')
    await expect(output).toBeVisible()
    const editor = codeMirror ? output.locator('.cm-content') : output.locator('textarea:visible')
    const expectText = async (value: string) => {
      const shown = value.replace(/\r\n?/g, '\n')
      if (codeMirror) {
        const lines = editor.locator('.cm-line')
        await expect(lines).toHaveText(shown.split('\n'), { useInnerText: true })
      } else {
        await expect(editor).toHaveValue(shown)
      }
      await expect
        .poll(() =>
          page.evaluate((key) => {
            const app = (document.querySelector('#app') as any).__vue_app__
            return app.config.globalProperties.$pinia._s.get(key).optimizedPrompt
          }, storeKey),
        )
        .toBe(value)
    }
    await expectText(before)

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
        score: { overall: 80, dimensions: [{ key: 'goal', label: 'Goal', score: 80 }] },
        summary: 'Synthetic exact replacement',
        improvements: [],
        patchPlan: [
          {
            op: 'replace',
            oldText: 'red red',
            newText: 'blue blue',
            instruction: 'Replace both words',
            occurrence: 1,
          },
        ],
      }
      evaluation.showDetail('prompt-only')
    })
    const drawer = page.getByTestId('evaluation-panel-drawer')
    await expect(drawer.getByTestId('patch-before')).toHaveText('−red red')
    await expect(drawer.getByTestId('patch-after')).toHaveText('+blue blue')
    await drawer.locator('.patch-apply-btn').click()
    await page.keyboard.press('Escape')
    await expect(drawer).not.toBeVisible()
    await expectText(after)

    // The full-screen representation shares the same history, not a second
    // stack that loses the patch when the original editor is unfocused.
    await output.getByTestId('output-expand').click()
    const expanded = page.getByTestId('output-fullscreen')
    const expandedEditor = codeMirror ? expanded.locator('.cm-content') : expanded.locator('textarea:visible')
    await expandedEditor.focus()
    await expandedEditor.press('Control+z')
    if (codeMirror)
      await expect(expandedEditor.locator('.cm-line')).toHaveText(before.split(/\r?\n/), {
        useInnerText: true,
      })
    else await expect(expandedEditor).toHaveValue(before.replace(/\r\n/g, '\n'))
    await expandedEditor.press('Control+y')
    if (codeMirror)
      await expect(expandedEditor.locator('.cm-line')).toHaveText(after.split(/\r?\n/), {
        useInnerText: true,
      })
    else await expect(expandedEditor).toHaveValue(after.replace(/\r\n/g, '\n'))
    await page.keyboard.press('Escape')
    await expect(expanded).not.toBeVisible()
    await expectText(after)

    await editor.focus()
    await editor.press('Control+z')
    await expectText(before)
    await editor.press('Control+y')
    await expectText(after)
    await editor.press('Control+z')
    await expectText(before)
    await editor.press('Control+Shift+z')
    await expectText(after)
    await editor.press('Control+z')
    await expectText(before)
    await editor.press('Control+End')
    await page.keyboard.type('!')
    await expectText(before + '!')
    await editor.press('Control+y')
    await expectText(before + '!')
    if (codeMirror) {
      // Built-in search/replace-all is a single isolated transaction.
      await editor.press('Control+f')
      const panel = output.locator('.cm-search')
      await expect(panel.locator('input[name="search"]')).toHaveAttribute('aria-label', 'Найти')
      await expect(panel.locator('input[name="replace"]')).toHaveAttribute('aria-label', 'Заменить')
      await expect(panel.locator('button[name="replaceAll"]')).toHaveText('Заменить все')
      await panel.locator('input[name="search"]').fill('red')
      await panel.locator('input[name="replace"]').fill('green')
      await panel.locator('button[name="replaceAll"]').click()
      await expectText((before + '!').replaceAll('red', 'green'))
      await panel.locator('button[name="close"]').click()
      await editor.press('Control+z')
      await expectText(before + '!')
      await editor.press('Control+Shift+z')
      await expectText((before + '!').replaceAll('red', 'green'))
    }
    expect(
      await page.evaluate((key) => {
        const app = (document.querySelector('#app') as any).__vue_app__
        return app.config.globalProperties.$pinia._s.get(key).prompt
      }, storeKey),
    ).toBe(original)
  })
}
