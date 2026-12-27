import type { SupportedLocale } from '../../i18n/locale'

/** Browser-only coordination. Each mounted editor retains its original stores, request
 * transports and write queue. The host sees identifiers and lifecycle signals only. */
export type SessionPreparation = 'ready' | 'busy' | 'save-failed'
export interface WorkspaceController {
  checkpoint(): Promise<boolean>
  prepareForUpdate(): Promise<SessionPreparation>
  discard(): void
  navigate(path: string): Promise<void>
  refreshShared(): void
  applyLocale(locale: SupportedLocale): void
  path(): string
}
export interface WorkspaceView {
  id(): string
  failed(): void
  register(controller: WorkspaceController): void
  locale(): SupportedLocale
  selectLocale(locale: SupportedLocale): void
  select(id: string): Promise<void>
  otherEditorsReady(): Promise<boolean>
  canClose(id: string): Promise<boolean>
  close(id: string, replacement: () => Promise<string>, remove: () => Promise<void>): Promise<void>
  reloadAfterImport(): void
  recovered(id: string): void
  routed(path: string): void
}
export interface WorkspaceHost {
  view(source: Window): WorkspaceView | undefined
}
declare global {
  interface Window {
    __poWorkspaceHost?: WorkspaceHost
  }
}
export function hostedWorkspace(): WorkspaceView | undefined {
  if (typeof window === 'undefined') return
  const local = window.__poWorkspaceHost?.view(window)
  if (local) return local
  if (window.parent === window) return
  // Never send messages, identifiers or grants to an unverified embedding origin.
  try {
    if (window.parent.location.origin === location.origin)
      return window.parent.__poWorkspaceHost?.view(window)
  } catch {
    /* Cross-origin embedding is unrelated to server sessions. */
  }
}
export function usesServerWorkspaces() {
  return (
    typeof window !== 'undefined' &&
    (
      window as Window & {
        runtime_config?: { SERVER_WORKSPACES?: boolean }
      }
    ).runtime_config?.SERVER_WORKSPACES === true
  )
}
