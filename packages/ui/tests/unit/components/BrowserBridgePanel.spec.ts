import { mount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import { expect, it, vi } from 'vitest'
import type { BrowserBridgeHost } from '@prompt-optimizer/core'
import { connectBrowserPage } from '../../../src/browser-bridge/client'
import { takeBrowserAuthorization } from '../../../src/browser-bridge/authorization-link'
import BrowserBridgePanel from '../../../src/components/app-layout/BrowserBridgePanel.vue'

vi.mock('../../../src/browser-bridge/client', () => ({
  browserLabel: () => 'Test browser',
  connectBrowserPage: vi.fn(),
}))
vi.mock('../../../src/browser-bridge/authorization-link', () => ({ takeBrowserAuthorization: vi.fn() }))

it('replaces pending controls with exactly one accessible alert on a connection failure', async () => {
  vi.mocked(takeBrowserAuthorization).mockReturnValueOnce({ port: 1, ticket: 'fixture', access: 'read' })
  vi.mocked(connectBrowserPage).mockImplementation((_host, _request, _label, _version, notify) => {
    notify('connecting')
    return { close: vi.fn() }
  })
  const wrapper = mount(BrowserBridgePanel, {
    props: { host: {} as BrowserBridgeHost, productVersion: '1.0.0' },
    global: {
      stubs: {
        NSpace: false,
        NAlert: false,
        NModal: {
          props: ['show'],
          template: '<section v-if="show"><slot /></section>',
        },
      },
    },
  })
  try {
    await wrapper.get('[data-testid="browser-bridge-authorize"]').trigger('click')
    await nextTick()
    const changed = vi.mocked(connectBrowserPage).mock.lastCall?.[4]
    expect(changed).toBeTypeOf('function')
    changed!('disconnected', 'CONNECTION_CLOSED')
    await flushPromises()
    expect(wrapper.findAll('[role="alert"]')).toHaveLength(1)
    expect(wrapper.get('[role="alert"]').text()).toContain('CONNECTION_CLOSED')
    expect(wrapper.find('[data-testid="browser-bridge-authorize"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="browser-bridge-cancel"]').exists()).toBe(false)
    await wrapper.get('button').trigger('click')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
  } finally {
    wrapper.unmount()
  }
})
