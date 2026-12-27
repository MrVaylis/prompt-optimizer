import { nextTick, ref, shallowReactive } from 'vue'
import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  selectWorkspacePointer,
  type SupportedLocale,
  type WorkspaceController,
  type WorkspaceHost,
  type WorkspaceView,
} from '@prompt-optimizer/ui'

interface Editor {
  key: string
  id: string
  path: string
  visited?: number
  initialPath?: string
  frame?: HTMLIFrameElement
  api?: WorkspaceController
  mounted?: () => void
  failed?: () => void
}

export function createWorkspaceHost() {
  const primary: Editor = { key: 'main', id: '', path: currentPath() }
  const active = ref(primary.key)
  const primaryClosed = ref(false)
  const frames = shallowReactive<Editor[]>([])
  let visits = 0
  let locale: SupportedLocale = DEFAULT_LOCALE
  const closing = new Set<Editor>()
  let switching = false
  let pruning = false
  let stopped = false
  const all = () => [primary, ...frames]
  const foreground = () => all().find((editor) => editor.key === active.value)!
  const byId = (id: string) => all().find((editor) => editor.id === id)

  function setRoute(path: string, replace: boolean) {
    if (path === currentPath()) return
    window.history[replace ? 'replaceState' : 'pushState'](history.state, '', '#' + path)
  }

  async function prune() {
    // Limit memory to the current editor + editors that still have work or unsaved data.
    if (pruning || switching) return
    pruning = true
    try {
      // Keep at most one warm secondary editor. Others are released only after
      // their real saves finish; a network failure must not discard the editor.
      const warm = [...frames].sort((a, b) => (b.visited ?? 0) - (a.visited ?? 0))[0]
      for (const editor of [...frames]) {
        if (editor === warm || closing.has(editor)) continue
        if (editor === foreground() || !editor.api) continue
        if (
          (await editor.api.checkpoint()) &&
          !stopped &&
          !switching &&
          !closing.has(editor) &&
          editor !== foreground()
        ) {
          editor.api.discard()
          frames.splice(frames.indexOf(editor), 1)
        }
      }
    } finally {
      pruning = false
    }
  }

  async function select(from: Editor, id: string) {
    if (from !== foreground() || switching || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id))
      throw new Error('Invalid session selection')
    if (from.id === id) return
    switching = true
    let created: Editor | undefined
    try {
      let target = byId(id)
      if (!target) {
        target = { key: crypto.randomUUID(), id, path: from.api?.path() || currentPath() }
        target.initialPath = target.path
        created = target
        const destination = target
        let timeout: ReturnType<typeof setTimeout>
        const mounted = new Promise<void>((resolve, reject) => {
          timeout = setTimeout(() => reject(new Error('Workspace initialization failed')), 30_000)
          destination.mounted = resolve
          destination.failed = () => reject(new Error('Workspace unavailable'))
        })
        frames.push(target)
        await nextTick()
        try {
          await mounted
        } finally {
          clearTimeout(timeout!)
          delete destination.mounted
          delete destination.failed
        }
      }
      target.visited = ++visits
      target.api?.applyLocale(locale)
      active.value = target.key
      selectWorkspacePointer(target.id)
      setRoute(target.api?.path() || target.path, true)
      target.frame?.focus()
      target.api?.refreshShared()
    } catch (error) {
      if (created && frames.includes(created)) frames.splice(frames.indexOf(created), 1)
      throw error
    } finally {
      switching = false
      void prune().catch(() => {})
    }
  }

  function adapter(editor: Editor): WorkspaceView {
    return {
      id: () => editor.id,
      failed: () => editor.failed?.(),
      register(controller) {
        editor.api = controller
        controller.applyLocale(locale)
        editor.mounted?.()
      },
      locale: () => locale,
      selectLocale(next) {
        if (editor !== foreground() || !SUPPORTED_LOCALES.includes(next)) return
        locale = next
        for (const entry of all()) entry.api?.applyLocale(locale)
      },
      select: (id) => select(editor, id),
      async otherEditorsReady() {
        if (switching) return false
        const others = all().filter((e) => e !== editor && e.id)
        return (await Promise.all(others.map((e) => e.api?.prepareForUpdate()))).every(
          (state) => state === 'ready',
        )
      },
      async canClose(id) {
        const owner = byId(id)
        return !owner || !!(await owner.api?.checkpoint())
      },
      async close(id, replacement, remove) {
        const owner = byId(id)
        if (!owner) {
          await remove()
          return
        }
        if (closing.has(owner)) throw new Error('Already closing')
        const controller = owner.api
        if (!controller) throw new Error('Workspace unavailable')
        const wasSelected = owner === foreground()
        closing.add(owner)
        try {
          if (!(await controller.checkpoint())) throw new Error('Workspace busy')
          // The replacement must actually open before deleting the visible editor.
          // A network failure leaves the old editor writable and recoverable.
          if (wasSelected) await select(owner, await replacement())
          if (!(await controller.checkpoint())) throw new Error('Workspace busy')
          await remove()
          controller.discard()
          if (owner === primary) {
            owner.id = ''
            primaryClosed.value = true
          } else {
            frames.splice(frames.indexOf(owner), 1)
          }
        } catch (error) {
          if (wasSelected && owner !== foreground()) await select(foreground(), owner.id)
          throw error
        } finally {
          closing.delete(owner)
        }
      },
      reloadAfterImport() {
        window.location.reload()
      },
      recovered(id) {
        editor.id = id
        if (editor === foreground()) selectWorkspacePointer(id)
      },
      routed(path) {
        editor.path = path
        if (editor === foreground()) setRoute(path, false)
      },
    }
  }

  const host: WorkspaceHost = {
    view(source) {
      const entry = source === window ? primary : frames.find((x) => x.frame?.contentWindow === source)
      return entry && adapter(entry)
    },
  }
  window.__poWorkspaceHost = host
  const restoreRoute = () => {
    void foreground().api?.navigate(currentPath())
  }
  window.addEventListener('hashchange', restoreRoute)
  const timer = setInterval(() => {
    void prune().catch(() => {})
  }, 5000)
  return {
    active,
    primary,
    frames,
    primaryClosed,
    bind(editor: Editor, element: unknown) {
      if (element instanceof HTMLIFrameElement) editor.frame = element
    },
    async prepareForUpdate() {
      if (switching || !foreground().api) return 'busy' as const
      const results = await Promise.all(
        all()
          .filter((e) => e.id)
          .map((e) => e.api?.prepareForUpdate() ?? 'busy'),
      )
      return results.includes('busy')
        ? ('busy' as const)
        : results.includes('save-failed')
          ? ('save-failed' as const)
          : ('ready' as const)
    },
    destroy() {
      stopped = true
      clearInterval(timer)
      window.removeEventListener('hashchange', restoreRoute)
      if (window.__poWorkspaceHost === host) delete window.__poWorkspaceHost
    },
  }
}

function currentPath() {
  const hash = location.hash.slice(1)
  return hash.startsWith('/') ? hash : '/'
}
