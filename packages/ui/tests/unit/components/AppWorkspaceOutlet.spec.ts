import { defineComponent } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { mount, flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import type { IPromptService } from '@prompt-optimizer/core'
import AppWorkspaceOutlet from '../../../src/components/app-layout/AppWorkspaceOutlet.vue'
import { createApiActivityJournal } from '../../../src/services/api-activity'

describe('AppWorkspaceOutlet', () => {
  it('keeps the journal mounted and registers the current routed workspace instance', async () => {
    const activity = createApiActivityJournal()
    const prompt = activity.observePromptService({
      optimizePrompt: async () => 'Synthetic result',
    } as IPromptService)
    await prompt.optimizePrompt({ targetPrompt: 'Synthetic input', modelKey: 'fixture', optimizationMode: 'user' })
    const workspace = (label: string) => defineComponent({
      template: '<article data-testid="workspace">{{ label }}</article>',
      setup() { return { label } },
    })
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/first', name: 'first', component: workspace('A') },
        { path: '/second', name: 'second', component: workspace('B') },
      ],
    })
    await router.push('/first')
    await router.isReady()
    const setWorkspaceRef = vi.fn()
    const wrapper = mount(AppWorkspaceOutlet, {
      props: { journal: activity.journal, setWorkspaceRef },
      global: { plugins: [router] },
    })
    await flushPromises()
    expect(wrapper.get('[data-testid="workspace"]').text()).toBe('A')
    expect(setWorkspaceRef).toHaveBeenLastCalledWith(expect.any(Object), 'first')
    const journalElement = wrapper.get('[data-testid="api-activity-journal"]').element
    expect(journalElement.textContent).toContain('optimizePrompt')

    await router.push('/second')
    await flushPromises()
    expect(wrapper.get('[data-testid="workspace"]').text()).toBe('B')
    expect(setWorkspaceRef).toHaveBeenLastCalledWith(expect.any(Object), 'second')
    expect(wrapper.get('[data-testid="api-activity-journal"]').element).toBe(journalElement)
    wrapper.unmount()
  })
})
