import { describe, expect, it, vi } from 'vitest'
import { reactive, ref } from 'vue'
import { useBasicWorkspaceLogic } from '../../src/composables/workspaces/useBasicWorkspaceLogic'
import type { AppServices } from '../../src/types/services'

vi.mock('vue-i18n', async (original) => ({
  ...(await original<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key }),
}))
vi.mock('../../src/composables/ui/useToast', () => ({
  useToast: () => ({ error: vi.fn(), warning: vi.fn(), success: vi.fn() }),
}))

function fixture() {
  const session: any = reactive({
    prompt: 'first input',
    optimizedPrompt: 'old output',
    reasoning: '',
    chainId: '',
    versionId: '',
    testContent: '',
    selectedOptimizeModelKey: 'fixture',
    selectedTestModelKey: 'fixture',
    selectedTemplateId: 'user-prompt-basic',
    selectedIterateTemplateId: 'iterate',
    isCompareMode: false,
    updatePrompt(value: string) {
      session.prompt = value
    },
    updateOptimizedResult(value: any) {
      session.optimizedPrompt = value.optimizedPrompt
      session.reasoning = value.reasoning || ''
      session.chainId = value.chainId
      session.versionId = value.versionId
    },
    updateTestContent() {},
    updateOptimizeModel() {},
    updateTestModel() {},
    updateTemplate() {},
    updateIterateTemplate() {},
    clearContent() {},
    saveSession: vi.fn(async () => true),
  })
  const pending: { request: any; handlers: any; finish: () => void }[] = []
  const promptService = {
    optimizePromptStream: vi.fn(
      (request, handlers) => new Promise<void>((finish) => pending.push({ request, handlers, finish })),
    ),
  }
  const historyManager = {
    createNewChain: vi.fn(async (record: any) => ({
      chainId: 'chain-' + record.originalPrompt,
      versions: [record],
      currentRecord: record,
    })),
  }
  const services = ref({ promptService, historyManager } as unknown as AppServices)
  const logic = useBasicWorkspaceLogic({
    services,
    sessionStore: session,
    optimizationMode: 'user',
    promptRecordType: 'userOptimize',
  })
  return { logic, pending, session, historyManager }
}

describe('Basic completion belongs to its original run', () => {
  it('aborts on a new input and ignores late events while a new optimization is running', async () => {
    const f = fixture()
    const first = f.logic.handleOptimize()
    expect(f.pending[0].request.targetPrompt).toBe('first input')
    f.pending[0].handlers.onToken('partial first')
    f.logic.prompt.value = 'second input'
    expect(f.pending[0].handlers.signal.aborted).toBe(true)
    const second = f.logic.handleOptimize()
    expect(f.logic.isOptimizing.value).toBe(true)
    f.pending[0].handlers.onToken('late first')
    await f.pending[0].handlers.onComplete()
    f.pending[0].finish()
    expect(await first).toBeNull()
    expect(f.logic.isOptimizing.value).toBe(true)
    f.pending[1].handlers.onToken('new second output')
    await f.pending[1].handlers.onComplete()
    f.pending[1].finish()
    expect(await second).toBe('new second output')
    expect(f.session.optimizedPrompt).toBe('new second output')
    expect(f.historyManager.createNewChain).toHaveBeenCalledOnce()
    expect(f.historyManager.createNewChain).toHaveBeenCalledWith(
      expect.objectContaining({ originalPrompt: 'second input', optimizedPrompt: 'new second output' }),
    )
    expect(f.logic.isOptimizing.value).toBe(false)
  })

  it('returns no success for incomplete or user-cancelled streams', async () => {
    const f = fixture()
    const cancelled = f.logic.handleOptimize()
    f.pending[0].handlers.onToken('partial')
    f.logic.cancelOptimize()
    await f.pending[0].handlers.onComplete()
    f.pending[0].finish()
    expect(await cancelled).toBeNull()
    const incomplete = f.logic.handleOptimize()
    f.pending[1].handlers.onToken('partial without completion')
    f.pending[1].finish()
    expect(await incomplete).toBeNull()
    expect(f.historyManager.createNewChain).not.toHaveBeenCalled()
  })
})
