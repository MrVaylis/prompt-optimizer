import type { DatabaseSync } from 'node:sqlite'
// tsup normalizes even node:-only builtins to bare imports; SQLite has no
// bare "sqlite" alias. Resolve it through Node itself, never through npm.
const SqliteDatabase = (process.getBuiltinModule('node:sqlite') as typeof import('node:sqlite')).DatabaseSync
import { mkdirSync, chmodSync } from 'node:fs'
import { join } from 'node:path'

export const lifetimes = [0, 48, 168, 720] as const
const modes = new Set([
  'basic-system',
  'basic-user',
  'pro-variable',
  'pro-multi',
  'image-text2image',
  'image-image2image',
  'image-multiimage',
  'video-create',
  'arena',
  'parallel-models',
  'parallel-last',
  'editor-history',
])
type Row = { id: string; number: number; name: string | null; ttl: number; updated: number; revision: number }
export class SessionFault extends Error {
  status: number
  constructor(status: number) {
    super('Session request failed')
    this.status = status
  }
}

/** All writes which cross tables take one synchronous SQLite transaction. No model keys,
 * history or global preferences are part of this database. Every lookup is owner-bound. */
export class WorkspaceStore {
  private db: DatabaseSync
  private now: () => number
  constructor(directory: string, now: () => number = Date.now) {
    mkdirSync(directory, { recursive: true, mode: 0o700 })
    const file = join(directory, 'workspaces.sqlite')
    this.db = new SqliteDatabase(file)
    chmodSync(file, 0o600)
    this.now = now
    this.db
      .exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;
      CREATE TABLE IF NOT EXISTS owners (id TEXT PRIMARY KEY, seq INTEGER NOT NULL DEFAULT 0, ttl INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES owners(id), number INTEGER NOT NULL, name TEXT, ttl INTEGER NOT NULL, updated INTEGER NOT NULL, revision INTEGER NOT NULL DEFAULT 1, UNIQUE(owner,number));
      CREATE INDEX IF NOT EXISTS session_owner ON sessions(owner,number);
      CREATE INDEX IF NOT EXISTS session_expiry ON sessions(updated) WHERE ttl>0;
      CREATE TABLE IF NOT EXISTS snapshots (session TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE, mode TEXT NOT NULL, revision INTEGER NOT NULL, value TEXT, PRIMARY KEY(session,mode));`)
  }
  ready() {
    this.db.prepare('SELECT seq FROM owners LIMIT 1').get()
  }
  close() {
    this.db.close()
  }
  expire() {
    this.db.prepare('DELETE FROM sessions WHERE ttl>0 AND updated+ttl*3600000<=?').run(this.now())
  }
  private runTransaction<T>(fn: () => T) {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const result = fn()
      this.db.exec('COMMIT')
      return result
    } catch (e) {
      this.db.exec('ROLLBACK')
      throw e
    }
  }
  private ensureOwner(id: string) {
    this.db.prepare('INSERT OR IGNORE INTO owners(id) VALUES (?)').run(id)
  }
  private requireOwnedSession(owner: string, id: string) {
    const row = this.db
      .prepare('SELECT id,number,name,ttl,updated,revision FROM sessions WHERE owner=? AND id=?')
      .get(owner, id)
    if (!row) throw new SessionFault(404)
    return row as unknown as Row
  }
  catalog(owner: string) {
    this.expire()
    this.ensureOwner(owner)
    return {
      ttl: this.db.prepare('SELECT ttl FROM owners WHERE id=?').get(owner)!.ttl,
      sessions: this.db
        .prepare('SELECT id,number,name,ttl,updated,revision FROM sessions WHERE owner=? ORDER BY number')
        .all(owner),
    }
  }
  policy(owner: string, ttl: number) {
    if (!lifetimes.includes(ttl as 0)) throw new SessionFault(400)
    this.ensureOwner(owner)
    this.db.prepare('UPDATE owners SET ttl=? WHERE id=?').run(ttl, owner)
  }
  private insertNewSession(owner: string, id: string) {
    this.ensureOwner(owner)
    if (Number(this.db.prepare('SELECT count(*) AS n FROM sessions WHERE owner=?').get(owner)!.n) >= 512)
      throw new SessionFault(429)
    const { seq, ttl } = this.db
      .prepare('UPDATE owners SET seq=seq+1 WHERE id=? RETURNING seq,ttl')
      .get(owner)!
    this.db
      .prepare('INSERT INTO sessions(id,owner,number,ttl,updated) VALUES (?,?,?,?,?)')
      .run(id, owner, seq, ttl, this.now())
  }
  create(owner: string, id: string) {
    this.expire()
    return this.runTransaction(() => {
      if (!this.db.prepare('SELECT id FROM sessions WHERE owner=? AND id=?').get(owner, id))
        this.insertNewSession(owner, id)
      return this.requireOwnedSession(owner, id)
    })
  }
  touch(owner: string, id: string) {
    this.expire()
    this.requireOwnedSession(owner, id)
    this.db.prepare('UPDATE sessions SET updated=? WHERE owner=? AND id=?').run(this.now(), owner, id)
  }
  load(owner: string, id: string) {
    this.touch(owner, id)
    const info = this.requireOwnedSession(owner, id)
    return {
      info,
      snapshots: Object.fromEntries(
        this.db
          .prepare('SELECT mode,revision,value FROM snapshots WHERE session=?')
          .all(id)
          .map((r) => [
            r.mode,
            { revision: r.revision, value: r.value === null ? null : JSON.parse(String(r.value)) },
          ]),
      ),
    }
  }
  recover(owner: string, id: string, input: unknown) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new SessionFault(400)
    const entries = Object.entries(input)
    if (!entries.length || entries.length > modes.size || entries.some(([key]) => !modes.has(key)))
      throw new SessionFault(400)
    this.expire()
    return this.runTransaction(() => {
      if (!this.db.prepare('SELECT id FROM sessions WHERE owner=? AND id=?').get(owner, id)) {
        this.insertNewSession(owner, id)
        for (const [key, value] of entries)
          this.db
            .prepare('INSERT INTO snapshots(session,mode,revision,value) VALUES(?,?,1,?)')
            .run(id, key, JSON.stringify(value))
      }
      return this.load(owner, id)
    })
  }
  edit(owner: string, id: string, revision: number, patch: { name?: string; ttl?: number }) {
    this.expire()
    return this.runTransaction(() => {
      const row = this.requireOwnedSession(owner, id)
      if (row.revision !== revision) throw new SessionFault(409)
      if (
        patch.name !== undefined &&
        (typeof patch.name !== 'string' || !patch.name.trim() || [...patch.name].length > 100)
      )
        throw new SessionFault(400)
      if (patch.ttl !== undefined && !lifetimes.includes(patch.ttl as 0)) throw new SessionFault(400)
      this.db
        .prepare('UPDATE sessions SET name=?,ttl=?,updated=?,revision=revision+1 WHERE id=? AND owner=?')
        .run(patch.name?.trim() ?? row.name, patch.ttl ?? row.ttl, this.now(), id, owner)
      return this.requireOwnedSession(owner, id)
    })
  }
  remove(owner: string, id: string, revision: number) {
    this.runTransaction(() => {
      const row = this.requireOwnedSession(owner, id)
      if (row.revision !== revision) throw new SessionFault(409)
      this.db.prepare('DELETE FROM sessions WHERE owner=? AND id=? AND revision=?').run(owner, id, revision)
    })
  }
  write(owner: string, id: string, mode: string, expected: number, value: unknown) {
    if (!modes.has(mode) || !Number.isSafeInteger(expected) || expected < 0 || value === undefined)
      throw new SessionFault(400)
    this.expire()
    return this.runTransaction(() => {
      this.requireOwnedSession(owner, id)
      const row = this.db
        .prepare('SELECT revision,value FROM snapshots WHERE session=? AND mode=?')
        .get(id, mode)
      const old = Number(row?.revision ?? 0),
        encoded = value === null ? null : JSON.stringify(value)
      if (old !== expected) {
        if (row && row.value === encoded) return { revision: old }
        throw new SessionFault(409)
      }
      this.db
        .prepare(
          'INSERT INTO snapshots(session,mode,revision,value) VALUES(?,?,?,?) ON CONFLICT(session,mode) DO UPDATE SET revision=excluded.revision,value=excluded.value',
        )
        .run(id, mode, old + 1, encoded)
      this.db
        .prepare('UPDATE sessions SET updated=?,revision=revision+1 WHERE owner=? AND id=?')
        .run(this.now(), owner, id)
      return { revision: old + 1 }
    })
  }
}
