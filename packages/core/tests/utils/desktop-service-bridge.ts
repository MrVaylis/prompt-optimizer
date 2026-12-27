import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createRequire } from 'node:module'
import { runInNewContext } from 'node:vm'
import { deserialize, serialize } from 'node:v8'
import ts from '@typescript/typescript6'
import { createVideoService } from '../../src/services/video/service'
import { safeSerializeForIPC } from '../../src/utils/ipc-serialization'

const desktopFile = (name: string) => readFileSync(resolve(process.cwd(), '../desktop', name), 'utf8')

/** Execute the real preload and service handlers; only Electron's transport is simulated. */
export function createDesktopServiceBridge(
  services: Record<string, unknown>,
  event: unknown = null,
): unknown {
  const source = desktopFile('main.js')
  const handlers = new Map<string, (...args: unknown[]) => Promise<unknown>>()
  const unit = ts.createSourceFile('main.js', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
  if (unit.parseDiagnostics.length) throw new Error('Desktop main source could not be parsed')
  const topLevelStatement = (name: string) => {
    const matches = unit.statements.filter((statement) =>
      ts.isFunctionDeclaration(statement)
        ? statement.name?.text === name
        : ts.isVariableStatement(statement) &&
          statement.declarationList.declarations.some(
            (declaration) => ts.isIdentifier(declaration.name) && declaration.name.text === name,
          ),
    )
    if (matches.length !== 1) throw new Error(`Expected one desktop service declaration: ${name}`)
    return matches[0].getText(unit)
  }
  const nativeLocale = createRequire(import.meta.url)(
    resolve(process.cwd(), '../desktop/config/ui-locale.js'),
  )
  const errorResponse = (error: unknown) => ({ success: false, error })
  runInNewContext(
    [
      topLevelStatement('safeSerialize'),
      topLevelStatement('getCurrentUiLocale'),
      topLevelStatement('desktopText'),
      topLevelStatement('setupIPC'),
      'setupIPC();',
    ].join('\n'),
    {
      preferenceService: undefined,
      ...nativeLocale,
      uiLocale: null,
      createVideoService,
      URL,
      ...services,
      safeSerializeForIPC,
      ipcMain: {
        handle: (channel: string, handler: (...args: unknown[]) => Promise<unknown>) =>
          handlers.set(channel, handler),
        on: () => {},
      },
      createSuccessResponse: (data: unknown) => ({ success: true, data }),
      createErrorResponse: errorResponse,
      createFavoriteErrorResponse: errorResponse,
      withModelNetwork: (handler: unknown) => handler,
      setupPreferenceHandlers: () => {},
      setupRemoteStorageHandlers: () => {},
      setupUpdateHandlers: () => {},
      console: { log: () => {}, warn: () => {}, error: () => {} },
    },
  )

  let api: unknown
  runInNewContext(desktopFile('preload.js'), {
    require: (name: string) => {
      if (name !== 'electron') throw new Error(`Unexpected preload dependency: ${name}`)
      return {
        contextBridge: {
          exposeInMainWorld: (_name: string, value: unknown) => {
            api = value
          },
        },
        ipcRenderer: {
          on: () => {},
          invoke: async (channel: string, ...args: unknown[]) => {
            const handler = handlers.get(channel)
            if (!handler) throw new Error(`Desktop handler not registered: ${channel}`)
            // Electron IPC copies plain values with V8 structured-clone semantics, including undefined.
            const result = await handler(event, ...deserialize(serialize(args)))
            return deserialize(serialize(result))
          },
        },
      }
    },
    setTimeout,
    clearTimeout,
  })
  return api
}
