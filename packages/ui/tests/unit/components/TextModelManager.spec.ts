import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import TextModelManager from '../../../src/components/TextModelManager.vue'
import LocalServiceDiscovery from '../../../src/components/LocalServiceDiscovery.vue'

const { manager } = vi.hoisted(() => ({ manager: { current: null as any } }))
vi.mock('../../../src/composables/model/useTextModelManager', () => ({
  useTextModelManager: () => manager.current,
}))
vi.mock('naive-ui', async (original) => ({
  ...(await original<typeof import('naive-ui')>()),
  useDialog: () => ({}),
}))
vi.mock('../../../src/composables/ui/useConfirmDialog', () => ({
  useConfirmDialog: () => ({ warning: async () => true }),
}))

describe('TextModelManager deletion updates', () => {
  it('opens a prefilled new-provider draft from the discovered service shortcut', async () => {
    const service = {
      kind: 'magpie' as const,
      name: 'Magpie',
      baseURL: 'http://localhost:3425/v1',
      status: 'ready' as const,
      models: [{ id: 'first', name: 'First' }],
    }
    manager.current = {
      models: ref([]),
      testingConnections: ref({}),
      isDefaultModel: () => false,
      cancelLocalModelRequest: vi.fn(),
      loadProviders: vi.fn(),
      loadModels: vi.fn(),
      prepareForLocalService: vi.fn().mockResolvedValue(true),
    }
    const wrapper = mount(TextModelManager, {
      props: { active: true },
      global: {
        stubs: {
          TextModelList: true,
          TextModelEditModal: true,
          LocalServiceDiscovery: true,
        },
      },
    })
    await flushPromises()
    const discovery = wrapper.findComponent(LocalServiceDiscovery)
    expect(discovery.props('active')).toBe(true)
    const before = wrapper.emitted('modelsUpdated')?.length ?? 0
    discovery.vm.$emit('select', service)
    await flushPromises()
    expect(manager.current.prepareForLocalService).toHaveBeenCalledWith(service)
    expect(wrapper.findComponent({ name: 'TextModelEditModal' }).props('show')).toBe(true)
    expect(wrapper.emitted('modelsUpdated')?.length ?? 0).toBe(before)
    wrapper.findComponent({ name: 'TextModelEditModal' }).vm.$emit('update:show', false)
    await flushPromises()
    expect(manager.current.cancelLocalModelRequest).toHaveBeenCalledOnce()
    expect(wrapper.findComponent({ name: 'TextModelEditModal' }).props('show')).toBe(false)
    wrapper.unmount()
  })

  it('does not open a late draft after the model manager closes', async () => {
    const pending = Promise.withResolvers<boolean>()
    manager.current = {
      models: ref([]),
      testingConnections: ref({}),
      isDefaultModel: () => false,
      cancelLocalModelRequest: vi.fn(),
      loadProviders: vi.fn(),
      loadModels: vi.fn(),
      prepareForLocalService: vi.fn().mockReturnValue(pending.promise),
    }
    const wrapper = mount(TextModelManager, {
      props: { active: true },
      global: {
        stubs: {
          TextModelList: true,
          TextModelEditModal: true,
          LocalServiceDiscovery: true,
        },
      },
    })
    await flushPromises()
    wrapper.findComponent(LocalServiceDiscovery).vm.$emit('select', { kind: 'magpie' })
    await wrapper.setProps({ active: false })
    expect(manager.current.cancelLocalModelRequest).toHaveBeenCalledOnce()
    pending.resolve(true)
    await flushPromises()
    expect(wrapper.findComponent({ name: 'TextModelEditModal' }).props('show')).toBe(false)
    expect(wrapper.findComponent(LocalServiceDiscovery).props('active')).toBe(false)
    wrapper.unmount()
  })
  it.each([false, true])(
    'notifies consumers after deleting a model (remaining models: %s)',
    async (hasRemaining) => {
      const models = ref([{ id: 'delete-me' }, ...(hasRemaining ? [{ id: 'remaining' }] : [])])
      manager.current = {
        models,
        testingConnections: ref({}),
        isDefaultModel: () => false,
        cancelLocalModelRequest: vi.fn(),
        loadProviders: vi.fn(),
        loadModels: vi.fn(),
        deleteModel: async (id: string) => {
          models.value = models.value.filter((model) => model.id !== id)
        },
      }
      const wrapper = mount(TextModelManager, {
        global: { stubs: { TextModelList: true, TextModelEditModal: true } },
      })
      await flushPromises()
      const before = wrapper.emitted('modelsUpdated')?.length || 0
      wrapper.findComponent({ name: 'TextModelList' }).vm.$emit('delete', 'delete-me')
      await flushPromises()
      expect(wrapper.emitted('modelsUpdated')).toHaveLength(before + 1)
      expect(wrapper.emitted('modelsUpdated')?.at(-1)).toEqual([hasRemaining ? 'remaining' : undefined])
      wrapper.unmount()
    },
  )
})

describe('Chrome placeholder visibility', () => {
  it('hides only the untouched placeholder and preserves explicitly disabled connections', async () => {
    const placeholder = {
      id: 'chrome-built-in',
      providerId: 'chrome-built-in',
      providerMeta: { id: 'chrome-built-in' },
      enabled: false,
      connectionConfig: {},
      activationState: { userConfigured: false },
    }
    const saved = { ...placeholder, id: 'custom-chrome', activationState: { userConfigured: true } }
    manager.current = {
      models: ref([placeholder, saved]),
      testingConnections: ref({}),
      isDefaultModel: () => false,
      cancelLocalModelRequest: vi.fn(),
      loadProviders: vi.fn(),
      loadModels: vi.fn(),
    }
    const wrapper = mount(TextModelManager, {
      global: { stubs: { TextModelList: true, TextModelEditModal: true, LocalServiceDiscovery: true } },
    })
    await flushPromises()
    expect(wrapper.findComponent({ name: 'TextModelList' }).props('models')).toEqual([saved])
    expect(wrapper.findComponent(LocalServiceDiscovery).props('models')).toHaveLength(2)
    wrapper.unmount()
  })
})

it('offers the shared edit and test actions once for the authorized subscription', async () => {
  const providerId = 'chatgpt-subscription'
  const connection = {
    id: providerId + ':current',
    name: 'Work plan',
    enabled: true,
    providerId,
    providerMeta: { id: providerId, name: 'ChatGPT' },
    modelMeta: { id: 'a', name: 'Text A' },
    connectionConfig: { subscriptionRef: 'current' },
  }
  vi.stubGlobal('electronAPI', {
    chatgptSubscription: {
      status: async () => ({
        status: 'connected',
        connectionRef: 'current',
        email: 'work@example.test',
        synced: true,
        count: 2,
        welcomed: true,
        persistent: true,
      }),
    },
  })
  manager.current = {
    models: ref([
      connection,
      { ...connection, id: providerId + ':other', connectionConfig: { subscriptionRef: 'other' } },
    ]),
    testingConnections: ref({}),
    cancelLocalModelRequest: vi.fn(),
    loadModels: vi.fn(),
    loadProviders: vi.fn(),
    prepareForEdit: vi.fn(),
    testConfigConnection: vi.fn(),
  }
  const wrapper = mount(TextModelManager, {
    props: { active: true },
    global: { stubs: { LocalServiceDiscovery: true, TextModelEditModal: true } },
  })
  try {
    await flushPromises()
    const rows = wrapper.findAll('[data-testid^="text-model-row-"]')
    expect(rows).toHaveLength(1)
    const row = rows[0]
    expect(row.text()).toContain('work@example.test')
    expect(wrapper.find('[data-testid="chatgpt-subscription"]').exists()).toBe(false)
    expect(row.find('button[aria-label="Дублировать"]').exists()).toBe(false)
    await row.get('button[aria-label="Проверить подключение"]').trigger('click')
    expect(manager.current.testConfigConnection).toHaveBeenCalledWith(connection.id)
    await row.get('button[aria-label="Редактировать"]').trigger('click')
    await flushPromises()
    expect(manager.current.prepareForEdit).toHaveBeenCalledWith(connection.id, true)
    expect(wrapper.getComponent({ name: 'TextModelEditModal' }).props('show')).toBe(true)
  } finally {
    wrapper.unmount()
    vi.unstubAllGlobals()
  }
})

describe('official API onboarding', () => {
  const providers = [
    { id: 'gemini', defaultBaseURL: 'https://generativelanguage.googleapis.com' },
    { id: 'openai', defaultBaseURL: 'https://api.openai.com/v1' },
    { id: 'anthropic', defaultBaseURL: 'https://api.anthropic.com' },
  ]
  function setupModels(models: any[] = []) {
    const form = ref({ providerId: '', connectionConfig: {} })
    manager.current = {
      models: ref(models),
      providers: ref(providers),
      form,
      testingConnections: ref({}),
      cancelLocalModelRequest: vi.fn(),
      loadProviders: vi.fn(),
      loadModels: vi.fn(),
      prepareForCreate: vi.fn(async (providerId: string) => {
        form.value = { providerId, connectionConfig: {} }
      }),
      prepareForEdit: vi.fn(async (id: string) => {
        const model = models.find((row) => row.id === id)
        form.value = { providerId: model.providerId, connectionConfig: { ...model.connectionConfig } }
      }),
    }
    return mount(TextModelManager, {
      props: { active: true },
      global: {
        stubs: {
          TextModelList: true,
          TextModelEditModal: true,
          LocalServiceDiscovery: true,
        },
      },
    })
  }

  it.each(['gemini', 'openai', 'anthropic'])(
    'opens %s in the existing editor without testing or signing in',
    async (providerId) => {
      const wrapper = setupModels()
      await flushPromises()
      expect(wrapper.text()).toContain('В этой веб-версии вход по тарифу ChatGPT или Codex недоступен.')
      expect(wrapper.find('[data-testid="official-provider-desktop-subscription"]').exists()).toBe(false)
      await wrapper.get(`[data-testid="official-provider-open-${providerId}"]`).trigger('click')
      await flushPromises()
      expect(manager.current.prepareForCreate).toHaveBeenCalledWith(providerId)
      expect(manager.current.form.value.providerId).toBe(providerId)
      expect(manager.current.form.value.connectionConfig.requestStyle).toBe(
        providerId === 'openai' ? 'responses' : undefined,
      )
      expect(wrapper.findComponent({ name: 'TextModelEditModal' }).props('show')).toBe(true)
      wrapper.unmount()
    },
  )

  it('distinguishes official, disabled, custom gateway and subscription configurations', async () => {
    const wrapper = setupModels([
      {
        id: 'openai-official',
        providerId: 'openai',
        enabled: true,
        modelId: 'available-model',
        connectionConfig: {
          apiKey: 'fixture-only-openai',
          baseURL: 'https://api.openai.com/v1/',
          requestStyle: 'chat_completions',
        },
      },
      {
        id: 'claude-disabled',
        providerId: 'anthropic',
        enabled: false,
        modelId: 'available-model',
        connectionConfig: { apiKey: 'fixture-only-anthropic' },
      },
      {
        id: 'gemini-proxy',
        providerId: 'gemini',
        enabled: true,
        modelId: 'available-model',
        connectionConfig: { apiKey: 'fixture-only-proxy', baseURL: 'https://example.invalid' },
      },
      {
        id: 'gemini-empty',
        providerId: 'gemini',
        enabled: true,
        modelId: 'available-model',
        connectionConfig: { apiKey: '    ' },
      },
      {
        id: 'subscription',
        providerId: 'chatgpt-subscription',
        enabled: true,
        modelId: 'available-model',
        connectionConfig: { subscriptionRef: 'fixture' },
      },
    ])
    await flushPromises()
    expect(wrapper.get('[data-testid="official-provider-status-openai"]').text()).toContain(
      'Настроено · не проверено',
    )
    expect(wrapper.get('[data-testid="official-provider-status-anthropic"]').text()).toContain(
      'Настроено · отключено',
    )
    expect(wrapper.get('[data-testid="official-provider-status-gemini"]').text()).toContain(
      'Требуется настройка',
    )
    expect(wrapper.text()).not.toContain('fixture-only-')
    await wrapper.get('[data-testid="official-provider-open-openai"]').trigger('click')
    await flushPromises()
    expect(manager.current.prepareForEdit).toHaveBeenCalledWith('openai-official', true)
    expect(manager.current.prepareForCreate).not.toHaveBeenCalled()
    expect(manager.current.form.value.connectionConfig.requestStyle).toBe('chat_completions')
    wrapper.unmount()
  })

  it('does not open a late official API draft after closing the manager', async () => {
    const wrapper = setupModels()
    const pending = Promise.withResolvers<void>()
    manager.current.prepareForCreate.mockReturnValue(pending.promise)
    await flushPromises()
    await wrapper.get('[data-testid="official-provider-open-openai"]').trigger('click')
    await wrapper.setProps({ active: false })
    pending.resolve()
    await flushPromises()
    expect(wrapper.getComponent({ name: 'TextModelEditModal' }).props('show')).toBe(false)
    wrapper.unmount()
  })
})
