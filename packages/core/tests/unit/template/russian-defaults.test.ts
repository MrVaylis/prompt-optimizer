import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { UI_SETTINGS_KEYS } from '../../../src/constants/storage-keys'
import { PreferenceService } from '../../../src/services/preference/service'
import { MemoryStorageProvider } from '../../../src/services/storage/memoryStorageProvider'
import { TemplateLanguageService } from '../../../src/services/template/languageService'
import { TemplateProcessor } from '../../../src/services/template/processor'
import { TemplateManager } from '../../../src/services/template/manager'

const types = new Set([
  'userOptimize',
  'optimize',
  'iterate',
  'conversationMessageOptimize',
  'contextUserOptimize',
  'contextIterate',
  'text2imageOptimize',
  'image2imageOptimize',
  'imageIterate',
  'videoOptimize',
  'videoIterate',
])

describe('default optimization catalog', () => {
  it.each(['fresh', 'saved English'])(
    'serves the approved 32 definitions and one bounded quality template to a %s profile',
    async (profile) => {
      const storage = new MemoryStorageProvider()
      const prefs = new PreferenceService(storage)
      if (profile === 'saved English') await prefs.set(UI_SETTINGS_KEYS.BUILTIN_TEMPLATE_LANGUAGE, 'en-US')
      const language = new TemplateLanguageService(prefs)
      await language.initialize()
      const manager = new TemplateManager(storage, language)
      const original = await manager.getTemplate('user-prompt-professional')
      const copy = {
        ...original,
        id: 'my-professional',
        name: 'My Copy (RU)',
        content: 'Мой текст',
        isBuiltin: false,
      }
      await manager.saveTemplate(copy)

      const all = await manager.listTemplates()
      const selected = all.filter((t) => t.isBuiltin && types.has(t.metadata.templateType))
      for (const t of selected) {
        const rendered = TemplateProcessor.processTemplate(t, {
          originalPrompt: 'Проверь {{topic}}',
          lastOptimizedPrompt: 'Сохрани {{topic}}',
          iterateInput: 'Сделай короче',
        })
        expect(rendered.map((m) => m.role)).toEqual(['system', 'user'])
        expect(rendered.map((m) => m.content).join('\n')).toMatch(
          /обязательн(?:ая лаконичность|ое сокращение воды)/i,
        )
      }
      const defaults = selected
        .map((t) => ({ id: t.id, name: t.name, description: t.metadata.description, content: t.content }))
        .sort((a, b) => (a.id < b.id ? -1 : 1))
      expect(defaults).toHaveLength(33)
      const quality = defaults.find((t) => t.id === 'user-prompt-professional-90')
      expect(quality?.name).toBe('Профессиональная 90+ бальная оптимизация')
      expect(quality?.content).toEqual(original.content)
      const existing = defaults.filter((t) => t.id !== 'user-prompt-professional-90')
      expect(defaults.filter((t) => typeof t.content === 'string')).toHaveLength(5)
      expect(defaults.every((t) => !t.name.endsWith('(RU)'))).toBe(true)
      const basic = defaults.filter((t) =>
        ['user-prompt-basic', 'user-prompt-professional', 'user-prompt-planning'].includes(t.id),
      )
      expect(basic.map((t) => t.name)).toEqual([
        'Базовая оптимизация',
        'Пошаговое планирование',
        'Профессиональная оптимизация',
      ])
      for (const t of basic) {
        expect(JSON.stringify(t.content)).toMatch(/отчёт дословно/)
        expect(JSON.stringify(t.content)).toMatch(/Markdown/)
      }
      expect(defaults.filter((t) => !/\p{Script=Cyrillic}/u.test(t.name)).map((t) => t.name)).toEqual([
        'Seedance 2.0',
      ])
      expect(defaults.every((t) => /\p{Script=Cyrillic}/u.test(t.description || ''))).toBe(true)
      expect(
        createHash('sha256')
          .update(
            JSON.stringify(
              existing
                .filter(
                  (t) =>
                    !['user-prompt-basic', 'user-prompt-professional', 'user-prompt-planning'].includes(t.id),
                )
                .map(({ id, content }) => ({ id, content })),
            ),
          )
          .digest('hex'),
      ).toBe('6fc43fd2e59f005e7c4d76b06f538d19e8e71fd85b8598af49a133c523a66496')
      // Includes every message role, placeholder, description and whitespace character.
      expect(createHash('sha256').update(JSON.stringify(existing)).digest('hex')).toBe(
        '3e0ed02a1d3c99ffd45bfe9716b38a00a046b8507a9ab5e669a8937bf7471b43',
      )
      expect(await manager.getTemplate(copy.id)).toMatchObject({
        name: copy.name,
        content: copy.content,
        isBuiltin: false,
      })
    },
  )
})
