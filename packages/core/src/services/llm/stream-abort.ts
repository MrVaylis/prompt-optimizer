import { APIUserAbortError } from 'openai/core/error'

/** A cancelled caller is not a provider failure. Match the actual abort, not
 * merely the fact the caller happened to cancel while an unrelated error arose. */
export function isExpectedStreamAbort(error: unknown, signal?: AbortSignal): boolean {
  return (
    !!signal?.aborted &&
    (error === signal.reason ||
      error instanceof APIUserAbortError ||
      (error instanceof Error && (error.name === 'AbortError' || error.name === 'APIUserAbortError')))
  )
}
