import { computed, effectScope, ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import type { Template } from '@prompt-optimizer/core'
import type { AppServices } from '../../../src/types/services'
import { useWorkspaceTemplatePicker } from '../../../src/composables/workspaces/useWorkspaceTemplateSelection'

describe('canonical template selection migration', () => {
  it('keeps the selected template kind when an exact historical mirror disappears', async () => {
    const make = (id: string, aliases: string[] = []): Template => ({
      id,
      name: id,
      content: 'Промпт',
      isBuiltin: true,
      metadata: {
        templateType: 'userOptimize',
        version: '1',
        lastModified: 1,
        supersededSelectionIds: aliases,
      },
    })
    const templates = [
      make('user-prompt-basic'),
      make('user-prompt-professional'),
      make('user-prompt-planning', ['legacy-planning']),
    ]
    const listTemplatesByType = vi.fn(async () => templates)
    const services = ref({ templateManager: { listTemplatesByType } } as unknown as AppServices)
    const selected = ref('legacy-planning')
    const scope = effectScope()
    const picker = scope.run(() =>
      useWorkspaceTemplatePicker(
        services,
        'userOptimize',
        computed({
          get: () => selected.value,
          set: (value) => {
            selected.value = value
          },
        }),
      ),
    )!
    try {
      await flushPromises()
      expect(picker.selected.value?.id).toBe('user-prompt-planning')
      expect(selected.value).toBe('user-prompt-planning')
      expect(picker.options.value.map((t) => t.value)).toEqual(templates.map((t) => t.id))
      // Choosing another canonical template remains independent of the migrated ID.
      selected.value = 'user-prompt-professional'
      await flushPromises()
      expect(picker.selected.value?.id).toBe('user-prompt-professional')
    } finally {
      scope.stop()
    }
  })
})
