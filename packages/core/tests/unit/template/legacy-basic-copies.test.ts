import { describe, expect, it } from 'vitest'
import { MemoryStorageProvider } from '../../../src/services/storage/memoryStorageProvider'
import { PreferenceService } from '../../../src/services/preference/service'
import { TemplateLanguageService } from '../../../src/services/template/languageService'
import { TemplateManager } from '../../../src/services/template/manager'
import type { MessageTemplate } from '../../../src/services/template/types'

describe('canonical Basic User template selection', () => {
  it('lists only four built-ins for exact old mirror copies, preserves storage and custom edits', async () => {
    const storage = new MemoryStorageProvider()
    const language = new TemplateLanguageService(new PreferenceService(storage))
    await language.initialize()
    const manager = new TemplateManager(storage, language)
    const oldNames = {
      'user-prompt-basic': 'Basic Optimization (RU)',
      'user-prompt-professional': 'Professional Optimization (RU)',
      'user-prompt-planning': 'Step-by-Step Planning (RU)',
    }
    for (const [id, name] of Object.entries(oldNames)) {
      const current = await manager.getTemplate(id)
      const content = (current.content as MessageTemplate[]).map((message) => ({ ...message }))
      const originalEnd = content[0]!.content.indexOf('\n\n## Сохранение структуры и отчётов')
      expect(originalEnd).toBeGreaterThan(0)
      content[0]!.content = content[0]!.content.slice(0, originalEnd)
      await manager.saveTemplate({ ...current, id: 'legacy-' + id, name, content, isBuiltin: false })
    }
    const choices = await manager.listTemplatesByType('userOptimize')
    expect(choices.map((t) => t.id).sort()).toEqual(
      [...Object.keys(oldNames), 'user-prompt-professional-90'].sort(),
    )
    for (const t of choices) {
      expect(t.metadata.supersededSelectionIds).toEqual(
        t.id === 'user-prompt-professional-90' ? undefined : ['legacy-' + t.id],
      )
    }
    const all = await manager.listTemplates()
    expect(all.filter((t) => t.metadata.templateType === 'userOptimize')).toHaveLength(7)
    const preserved = await manager.getTemplate('legacy-user-prompt-basic')
    expect(preserved.name).toEqual(oldNames['user-prompt-basic'])
    expect(JSON.parse(await manager.exportTemplate(preserved.id))).toEqual(preserved)
    const editedContent = (preserved.content as MessageTemplate[]).map((t) => ({ ...t }))
    editedContent[0]!.content += '\nМоё личное правило.'
    await manager.saveTemplate({ ...preserved, id: 'personal-basic', content: editedContent })
    const customNamed = { ...preserved, id: 'personal-named', name: 'Мой шаблон' }
    await manager.saveTemplate(customNamed)
    expect(
      (await manager.listTemplatesByType('userOptimize'))
        .filter((t) => !t.isBuiltin)
        .map((t) => t.id)
        .sort(),
    ).toEqual(['personal-basic', 'personal-named'])
    // Explicit Chinese selection is not silently overridden or stripped of the Russian user copies.
    await manager.changeBuiltinTemplateLanguage('zh-CN')
    expect(await manager.listTemplatesByType('userOptimize')).toHaveLength(9)
  })
})
