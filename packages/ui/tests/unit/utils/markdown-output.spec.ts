import { describe, expect, it } from 'vitest'
import { prepareMarkdownOutput } from '../../../src/utils/markdown-output'

const render = (content: string, previewHtml: boolean) => {
  const result = prepareMarkdownOutput(content, previewHtml)
  if (result.kind !== 'html') throw new Error('Expected HTML output')
  return result.html
}

describe('prepareMarkdownOutput CJK emphasis', () => {
  it.each([false, true])(
    'bolds text that ends in CJK punctuation before a CJK letter (previewHtml: %s)',
    (previewHtml) => {
      expect(render('**注意：**请先备份数据。', previewHtml)).toContain(
        '<strong>注意：</strong>请先备份数据。',
      )
      expect(render('1. **角色定位：**你是一名资深产品经理', previewHtml)).toContain(
        '<strong>角色定位：</strong>你是一名资深产品经理',
      )
      expect(render('**「重点」**内容', previewHtml)).toContain('<strong>「重点」</strong>内容')
      expect(render('**この文は強調されます。**次の文。', previewHtml)).toContain(
        '<strong>この文は強調されます。</strong>次の文。',
      )
    },
  )

  it('keeps emphasis that CommonMark already handles', () => {
    expect(render('**角色**：你是 *a* **b**', false)).toBe(
      '<p><strong>角色</strong>：你是 <em>a</em> <strong>b</strong></p>\n',
    )
    expect(render('2 * 3 * 4', false)).toBe('<p>2 * 3 * 4</p>\n')
  })
})

describe('Markdown workspace preview line fidelity', () => {
  it.each([false, true])(
    'preserves one break, blank paragraphs, repeated empty source lines and exact punctuation (HTML preview: %s)',
    (previewHtml) => {
      const source =
        'Первая строка\r\nВторая строка  \r\nТретья строка\r\n\r\n\r\n"Отчёт" -- без изменений...'
      const html = render(source, previewHtml)
      expect(html).toContain('<p>Первая строка<br>Вторая строка<br>Третья строка</p>')
      expect(html).toContain('<div class="markdown-blank-gap" aria-hidden="true"><br></div>')
      expect(html).toContain('<p>&quot;Отчёт&quot; -- без изменений...</p>')
      expect(html).not.toContain('<br>\nВторая строка')
    },
  )

  it.each([false, true])(
    'does not collapse tight list lines or alter code fences and tables (HTML preview: %s)',
    (previewHtml) => {
      const source =
        '- Первая строка пункта\n  Продолжение пункта\n\n```text\nfirst\n\n  second\n```\n\n| A | B |\n|---|---|\n| 1 | 2 |'
      const html = render(source, previewHtml)
      expect(html).toMatch(/Первая строка пункта<br>Продолжение пункта/u)
      expect(html).toContain('first\n\n  second')
      expect(html).toContain('<table>')
      expect(html).toContain('<td>1</td>')
      expect(html).toContain('<td>2</td>')
      expect(html).not.toContain('markdown-blank-gap')
      expect(source).toContain('first\n\n  second')
    },
  )

  it('does not duplicate source blank lines within an unfinished code fence', () => {
    const html = render('```text\nline\n\n', false)
    expect(html).toContain('line\n\n')
    expect(html).not.toContain('markdown-blank-gap')
  })
})
