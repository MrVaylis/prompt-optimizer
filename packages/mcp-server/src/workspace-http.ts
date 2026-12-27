import express, { type Express, type Request, type Response } from 'express'
import { randomBytes, createHash } from 'node:crypto'
import { WorkspaceStore, SessionFault } from './workspace-store.js'

const uuid = (id: unknown): string => {
  if (typeof id !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))
    throw new SessionFault(400)
  return id
}
export function registerWorkspaceRoutes(app: Express, directory: string) {
  const store = new WorkspaceStore(directory)
  const timer = setInterval(() => {
    try {
      store.expire()
    } catch {
      /* Retry on next request, never log prompt data. */
    }
  }, 60_000)
  timer.unref()
  const route = express.Router()
  route.use((req, res, next) => {
    res.set('Cache-Control', 'private, no-store')
    // No CORS. A non-simple header also protects plain HTTP loopback deployments.
    if (
      req.get('x-workspace-client') !== '1' ||
      ['cross-site', 'same-site'].includes(req.get('sec-fetch-site') ?? '')
    ) {
      res.sendStatus(403)
      return
    }
    // Only the same-container reverse proxy may reach the persistent workspace API.
    if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')) {
      res.sendStatus(403)
      return
    }
    if (req.method === 'GET' && req.path === '/ready') {
      try {
        store.ready()
        res.json({ ready: true })
      } catch {
        res.status(503).json({ ready: false })
      }
      return
    }
    const existing = /\bpo_workspace=([a-f0-9]{64})(?:;|$)/.exec(req.get('cookie') ?? '')?.[1]
    if (!existing && !(req.method === 'POST' && req.path === '/open')) {
      res.sendStatus(401)
      return
    }
    const token = existing ?? randomBytes(32).toString('hex')
    if (req.path === '/open')
      res.cookie('po_workspace', token, {
        httpOnly: true,
        sameSite: 'strict',
        secure: req.secure || req.get('x-forwarded-proto') === 'https',
        path: '/api/workspaces',
        maxAge: 400 * 86400_000,
      })
    res.locals.workspaceOwner = createHash('sha256').update(token).digest('hex')
    next()
  })
  route.use(express.json({ limit: '8mb' }))
  const run =
    (body: (req: Request, res: Response, owner: string) => unknown) => (req: Request, res: Response) => {
      try {
        const response = body(req, res, String(res.locals.workspaceOwner))
        res.json(response ?? { ok: true })
      } catch (e) {
        res.status(e instanceof SessionFault ? e.status : 500).json({ error: 'workspace_request_failed' })
      }
    }
  route.post(
    '/open',
    run((_q, _s, o) => store.catalog(o)),
  )
  route.get(
    '/',
    run((_q, _s, o) => store.catalog(o)),
  )
  route.put(
    '/policy',
    run((q, _s, o) => store.policy(o, q.body?.ttl)),
  )
  route.post(
    '/',
    run((q, _s, o) => store.create(o, uuid(q.body?.id))),
  )
  route.post(
    '/recover',
    run((q, _s, o) => store.recover(o, uuid(q.body?.id), q.body?.snapshots)),
  )
  route.get(
    '/:id',
    run((q, _s, o) => store.load(o, uuid(q.params.id))),
  )
  route.put(
    '/:id',
    run((q, _s, o) => store.edit(o, uuid(q.params.id), q.body?.revision, q.body ?? {})),
  )
  route.delete(
    '/:id',
    run((q, _s, o) => store.remove(o, uuid(q.params.id), q.body?.revision)),
  )
  route.post(
    '/:id/touch',
    run((q, _s, o) => store.touch(o, uuid(q.params.id))),
  )
  route.put(
    '/:id/snapshot/:mode',
    run((q, _s, o) =>
      store.write(o, uuid(q.params.id), String(q.params.mode), q.body?.revision, q.body?.value),
    ),
  )
  app.use('/api/workspaces', route)
  return () => {
    clearInterval(timer)
    store.close()
  }
}
