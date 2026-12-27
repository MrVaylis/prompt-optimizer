import { describe, it, expect } from 'vitest'
import { analysisPreview } from '../../../src/utils/analysis-preview'
describe('analysis drawer submission preview', () => {
  it('leaves ordinary Markdown unchanged and masks recognizable credentials without changing the source', () => {
    const markdown = '# Задача\n\n- Пункт **один**\n- Пункт два'
    expect(analysisPreview(markdown)).toBe(markdown)
    const source =
      'Authorization: Bearer synthetic-test-value\n{"apiKey":"test-key","password":"test phrase"}'
    const display = analysisPreview(source)
    expect(display).toContain('Bearer […]')
    expect(display).not.toContain('synthetic-test-value')
    expect(display).not.toContain('test-key')
    expect(display).not.toContain('test phrase')
    expect(source).toContain('synthetic-test-value')
  })
})
