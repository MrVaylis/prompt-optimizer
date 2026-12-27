import { describe, expect, it, vi } from 'vitest'
import {
  optimizationStreamHandlers,
  protectPromptBlocks,
  restorePromptBlocks,
} from '../../../src/services/prompt/protected-source'

describe('preserve attached reports and Markdown source blocks', () => {
  it('preserves a report section byte-for-byte, including CRLF, nested headings and fences', () => {
    const report =
      [
        '## Промежуточный отчёт',
        '',
        'Повтор. Повтор.',
        '### Измерения',
        '',
        '| Показатель | Значение |',
        '|---|---|',
        '| RAM | 32 ГБ |',
        '',
        '~~~~markdown',
        '## Это заголовок внутри кода',
        '~~~',
        '~~~~',
        '',
      ].join('\r\n') + '\r\n'
    const original = '# Задача\r\nУточни план.\r\n' + report + '## Требования\r\nПроверь результат.'
    const protectedPrompt = protectPromptBlocks(original)!
    expect(protectedPrompt.blocks).toHaveLength(1)
    expect(protectedPrompt.blocks[0]!.content).toBe(report)
    expect(restorePromptBlocks(protectedPrompt.text, protectedPrompt)).toBe(original)
    const edited =
      '# Задача\r\nСоставь короткий план.\r\n' +
      protectedPrompt.blocks[0]!.marker +
      '\n## Требования\nПроверь два результата.'
    expect(restorePromptBlocks(edited, protectedPrompt)).toBe(
      '# Задача\r\nСоставь короткий план.\r\n' + report + '## Требования\nПроверь два результата.',
    )
  })

  it('preserves a labelled fenced report, another fenced source, and a tagged report independently', () => {
    const chunks = [
      'Отчёт:\n\n~~~text\n  исходное  измерение\n~~~\n',
      '```json\n{"name":"{{topic}}"}\n```\n',
      '<report>\nОтдельный исходный отчёт.\n</report>\n',
    ]
    const original = 'Составь план.\n' + chunks.join('Следующее условие.\n') + 'Готово.'
    const protection = protectPromptBlocks(original)!
    expect(protection.blocks.map((block) => block.content)).toEqual(chunks)
    expect(restorePromptBlocks(protection.text, protection)).toBe(original)
  })

  it('preserves an unclosed fence and a report with no final newline without adding text', () => {
    for (const original of [
      'Сохрани\n~~~md\n- исходная строка',
      'Предисловие\n# Отчёт\nТекст без завершающего переноса',
    ]) {
      const protection = protectPromptBlocks(original)!
      expect(restorePromptBlocks(protection.text, protection)).toBe(original)
    }
  })

  it('leaves normal Markdown editable, and avoids marker collisions with literal user text', () => {
    expect(protectPromptBlocks('# Задача\n- **Уточни** план.\n> Условие')).toBeUndefined()
    const original = 'Тест ⟦PO_KEEP_0_1⟧\n<report>Точный текст</report>'
    const protection = protectPromptBlocks(original)!
    expect(protection.markerPrefix).not.toBe('⟦PO_KEEP_0_')
    expect(restorePromptBlocks(protection.text, protection)).toBe(original)
  })

  it.each(['missing', 'duplicate', 'reordered', 'embedded', 'fenced'])(
    'fails closed for %s markers',
    (variant) => {
      const protection = protectPromptBlocks('<report>Первый</report>\nИнструкция\n<report>Второй</report>')!
      const [a, b] = protection.blocks.map((block) => block.marker)
      const edited =
        variant === 'missing'
          ? a!
          : variant === 'duplicate'
            ? [a, a, b].join('\n')
            : variant === 'reordered'
              ? [b, a].join('\n')
              : variant === 'fenced'
                ? ['~~~md', a, b, '~~~'].join('\n')
                : 'Измени ' + a + '\n' + b
      expect(() => restorePromptBlocks(edited, protection)).toThrow(/сохранить все выделенные блоки/)
    },
  )

  it('buffers protected partial tokens, restores exact content, and retains final metadata', async () => {
    const original = 'Составь план.\n## Отчёт\nА   Б\nИтог.'
    const protection = protectPromptBlocks(original)!
    const callbacks = { onToken: vi.fn(), onReasoningToken: vi.fn(), onComplete: vi.fn(), onError: vi.fn() }
    const validate = vi.fn()
    const handlers = optimizationStreamHandlers(callbacks, validate, protection)
    handlers.onToken('Уточни план.\n')
    const marker = protection.blocks[0]!.marker
    handlers.onToken(marker.slice(0, 5))
    handlers.onToken(marker.slice(5))
    expect(callbacks.onToken).not.toHaveBeenCalled()
    const final = 'Уточни план.\n' + marker
    await handlers.onComplete({ content: final, metadata: { model: 'qa' } })
    const restored = 'Уточни план.\n## Отчёт\nА   Б\nИтог.'
    expect(validate).toHaveBeenCalledWith(restored)
    expect(callbacks.onToken).toHaveBeenCalledExactlyOnceWith(restored)
    expect(callbacks.onComplete).toHaveBeenCalledExactlyOnceWith({
      content: restored,
      metadata: { model: 'qa' },
    })
    expect(callbacks.onError).not.toHaveBeenCalled()
  })

  it('publishes neither text nor successful completion when the model omits the report marker', async () => {
    const protection = protectPromptBlocks('План\n## Отчёт\nОригинал')!
    const callbacks = { onToken: vi.fn(), onComplete: vi.fn(), onError: vi.fn() }
    const handlers = optimizationStreamHandlers(callbacks, vi.fn(), protection)
    handlers.onToken('Лишь часть запроса')
    await handlers.onComplete()
    expect(callbacks.onToken).not.toHaveBeenCalled()
    expect(callbacks.onComplete).not.toHaveBeenCalled()
    expect(callbacks.onError).toHaveBeenCalledTimes(1)
  })

  it('preserves Setext reports and annotated report blockquotes without including later instructions', () => {
    const original =
      'Задача.\nОтчёт\n=====\nТекст.\n\n# Действия\n> **Отчёт:**\n> Прямой текст.\n\nСделай вывод.'
    const protection = protectPromptBlocks(original)!
    expect(protection.blocks.map((block) => block.content)).toEqual([
      'Отчёт\n=====\nТекст.\n\n',
      '> **Отчёт:**\n> Прямой текст.\n',
    ])
    expect(restorePromptBlocks(protection.text, protection)).toBe(original)
  })

  it('refuses to duplicate a block outside its designated marker', () => {
    const protection = protectPromptBlocks('План\n<report>Дословный отчёт</report>')!
    expect(() =>
      restorePromptBlocks(protection.text + '\n' + protection.blocks[0]!.content, protection),
    ).toThrow()
  })

  it('keeps the normal unprotected streaming behavior', async () => {
    const callbacks = { onToken: vi.fn(), onComplete: vi.fn(), onError: vi.fn() }
    const handlers = optimizationStreamHandlers(callbacks, vi.fn())
    handlers.onToken('обычный токен')
    expect(callbacks.onToken).toHaveBeenCalledExactlyOnceWith('обычный токен')
    await handlers.onComplete({ content: 'обычный токен' })
    expect(callbacks.onComplete).toHaveBeenCalledExactlyOnceWith({ content: 'обычный токен' })
  })
})
