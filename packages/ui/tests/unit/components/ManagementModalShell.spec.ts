import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import ManagementModalShell from '../../../src/components/common/ManagementModalShell.vue'
import EvaluationPanel from '../../../src/components/evaluation/EvaluationPanel.vue'

vi.mock('../../../src/composables/ui/useWorkspaceLayout', () => ({
  useWorkspaceLayout: () => ({ isCompact: ref(false) }),
}))
vi.mock('../../../src/composables/ui/useCompactModalBack', () => ({ useCompactModalBack: vi.fn() }))

describe('management modal close label', () => {
  afterEach(() => vi.restoreAllMocks())
  it('localizes the native close button and preserves its click behavior', async () => {
    const host = document.createElement('div')
    const target = document.createElement('div')
    document.body.append(host, target)
    const wrapper = mount(ManagementModalShell, {
      attachTo: host,
      props: { show: true, title: 'Менеджер' },
      attrs: { to: target },
      global: { stubs: { Teleport: false } },
    })
    try {
      await flushPromises()
      const close = target.querySelector<HTMLButtonElement>('.n-card-header__close')
      expect(close?.getAttribute('aria-label')).toBe('Закрыть')
      close?.click()
      await flushPromises()
      expect(wrapper.emitted('update:show')).toEqual([[false]])
    } finally {
      wrapper.unmount()
      target.remove()
      host.remove()
    }
  })
  it('localizes the native evaluation drawer close and preserves its click behavior', async () => {
    const host = document.createElement('div')
    const target = document.createElement('div')
    document.body.append(host, target)
    const wrapper = mount(EvaluationPanel, {
      attachTo: host,
      props: {
        show: true,
        isEvaluating: false,
        currentType: 'prompt-only',
        result: null,
        streamContent: '',
        error: null,
        scoreLevel: null,
      },
      attrs: { to: target },
      global: { stubs: { Teleport: false } },
    })
    try {
      await flushPromises()
      const close = target.querySelector<HTMLButtonElement>('.n-drawer-header__close')
      expect(close?.getAttribute('aria-label')).toBe('Закрыть')
      close?.click()
      await flushPromises()
      expect(wrapper.emitted('update:show')).toEqual([[false]])
    } finally {
      wrapper.unmount()
      target.remove()
      host.remove()
    }
  })
})
