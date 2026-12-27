import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { WorkspaceController, WorkspaceView } from '@prompt-optimizer/ui'
import { createWorkspaceHost } from '../../src/workspaceHost'

const pointer = vi.hoisted(() => vi.fn())
vi.mock('@prompt-optimizer/ui', () => ({
  selectWorkspacePointer: pointer,
  DEFAULT_LOCALE: 'ru-RU',
  SUPPORTED_LOCALES: ['ru-RU', 'zh-CN', 'zh-TW'],
}))

const A = '00000000-0000-4000-8000-000000000001'
const B = '00000000-0000-4000-8000-000000000002'

describe('workspace host lifecycle invariants', () => {
  let shell: ReturnType<typeof createWorkspaceHost> | undefined
  afterEach(() => {
    shell?.destroy()
    document.body.replaceChildren()
    pointer.mockClear()
  })

  // Exhaust the product of active editor (A/B), busy state (idle/A/B/both)
  // and whether the two completions arrive in request order or in reverse.
  for (const active of [A, B])
    for (const mask of [0, 1, 2, 3])
      for (const reverse of [false, true]) {
        it(`selection=${active === A ? 'A' : 'B'}, busy=${mask}, reverse=${reverse}`, async () => {
          shell = createWorkspaceHost()
          shell.primary.id = A
          const host = window.__poWorkspaceHost!
          const a = host.view(window)!
          let busy = mask
          const controller = (bit: number): WorkspaceController => ({
            checkpoint: async () => !(busy & bit),
            prepareForUpdate: async () => (busy & bit ? 'busy' : 'ready'),
            discard: vi.fn(),
            navigate: vi.fn(),
            refreshShared: vi.fn(),
            applyLocale: vi.fn(),
            path: () => '/basic/user',
          })
          a.register(controller(1))
          const selection = a.select(B)
          await nextTick()
          const element = document.createElement('iframe')
          document.body.append(element)
          shell.bind(shell.frames[0]!, element)
          const b = host.view(element.contentWindow!)!
          b.register(controller(2))
          await selection
          if (active === A) await b.select(A)
          const owner: WorkspaceView = active === A ? a : b
          for (const bit of reverse ? [2, 1] : [1, 2]) {
            expect(a.id()).toBe(A)
            expect(b.id()).toBe(B)
            expect(await shell.prepareForUpdate()).toBe(busy ? 'busy' : 'ready')
            expect(await owner.canClose(A)).toBe(!(busy & 1))
            expect(await owner.canClose(B)).toBe(!(busy & 2))
            expect(await owner.otherEditorsReady()).toBe(!(busy & (active === A ? 2 : 1)))
            busy &= ~bit
          }
          expect(await shell.prepareForUpdate()).toBe('ready')
          expect(pointer.mock.calls.at(-1)).toEqual([active])
        })
      }

  it('shares only the active tab language, rejecting late changes from parked editors', async () => {
    shell = createWorkspaceHost()
    shell.primary.id = A
    const host = window.__poWorkspaceHost!
    const a = host.view(window)!
    const controller = (): WorkspaceController => ({
      checkpoint: async () => true,
      prepareForUpdate: async () => 'ready',
      discard: vi.fn(),
      navigate: vi.fn(),
      refreshShared: vi.fn(),
      applyLocale: vi.fn(),
      path: () => '/basic/user',
    })
    const aController = controller()
    a.register(aController)
    expect(a.locale()).toBe('ru-RU')
    a.selectLocale('zh-CN')
    const selection = a.select(B)
    await nextTick()
    const element = document.createElement('iframe')
    document.body.append(element)
    shell.bind(shell.frames[0]!, element)
    const b = host.view(element.contentWindow!)!
    expect(b.locale()).toBe('zh-CN')
    const bController = controller()
    b.register(bController)
    await selection
    expect(bController.applyLocale).toHaveBeenLastCalledWith('zh-CN')
    b.selectLocale('zh-TW')
    a.selectLocale('ru-RU')
    expect(a.locale()).toBe('zh-TW')
    expect(b.locale()).toBe('zh-TW')
    expect(aController.applyLocale).toHaveBeenLastCalledWith('zh-TW')
    await b.select(A)
    a.selectLocale('ru-RU')
    expect(bController.applyLocale).toHaveBeenLastCalledWith('ru-RU')
    shell.destroy()
    shell = createWorkspaceHost()
    expect(window.__poWorkspaceHost!.view(window)!.locale()).toBe('ru-RU')
  })
})
