import { shallowRef } from 'vue'
import type {
  EvaluationRequest,
  EvaluationStreamHandlers,
  IEvaluationService,
  IPromptService,
  LLMResponse,
  StreamHandlers,
} from '@prompt-optimizer/core'

export type ApiActivityMethod =
  | 'optimizePrompt'
  | 'optimizePromptStream'
  | 'optimizeMessage'
  | 'optimizeMessageStream'
  | 'iteratePrompt'
  | 'iteratePromptStream'
  | 'evaluate'
  | 'evaluateStream'
export type ApiActivityOperation =
  | 'optimization'
  | 'messageOptimization'
  | 'iteration'
  | 'analysis'
  | 'iterationAnalysis'
  | 'resultAnalysis'
  | 'compareAnalysis'
export type ApiActivityTerminal = 'succeeded' | 'failed' | 'cancelled' | 'unconfirmed'
export type ApiActivityPhase =
  | 'started'
  | 'serviceDispatch'
  | 'providerDispatch'
  | 'progress'
  | ApiActivityTerminal
export type ApiActivityErrorKind =
  | 'configuration'
  | 'authentication'
  | 'rateLimit'
  | 'connection'
  | 'timeout'
  | 'provider'
  | 'invalidResponse'
  | 'unknown'

export interface ApiActivityFailure {
  kind: ApiActivityErrorKind
  /** Only a numeric HTTP status actually carried by an error, never a body or message. */
  httpStatus?: number
}

export interface ApiActivityEvent {
  phase: ApiActivityPhase
  elapsedMs: number
}

export interface ApiActivityRun {
  id: number
  operation: ApiActivityOperation
  method: ApiActivityMethod
  startedAt: number
  events: readonly ApiActivityEvent[]
  providerDispatchCount: number
  serviceTier?: string
  terminal?: ApiActivityTerminal
  failure?: ApiActivityFailure
}

export interface ApiActivityJournal {
  /** Read the reactive snapshot without exposing a nested Ref to AppServices. */
  getRuns(): readonly ApiActivityRun[]
  clearCompleted(): void
}

interface ActivityHandle {
  mark(phase: 'serviceDispatch' | 'providerDispatch' | 'progress'): void
  tier(value: string): void
  finish(terminal: ApiActivityTerminal, failure?: ApiActivityFailure): void
}

// Strictly bounded completed runs, and one entry per phase (never one per token).
// Active runs remain visible, including simultaneous comparisons/auto-mode calls.
const MAX_COMPLETED = 16
const operationByMethod: Record<ApiActivityMethod, ApiActivityOperation> = {
  optimizePrompt: 'optimization',
  optimizePromptStream: 'optimization',
  optimizeMessage: 'messageOptimization',
  optimizeMessageStream: 'messageOptimization',
  iteratePrompt: 'iteration',
  iteratePromptStream: 'iteration',
  evaluate: 'analysis',
  evaluateStream: 'analysis',
}

function evaluationOperation(request: EvaluationRequest): ApiActivityOperation {
  switch (request.type) {
    case 'prompt-iterate':
      return 'iterationAnalysis'
    case 'result':
      return 'resultAnalysis'
    case 'compare':
      return 'compareAnalysis'
    default:
      return 'analysis'
  }
}

/** Fixed error labels only. Never read message, stack, body, request, response, URL or headers. */
function classifyError(error: unknown): ApiActivityFailure {
  let kind: ApiActivityErrorKind = 'unknown'
  let current = error
  try {
    // The evaluation service can wrap an SDK Error as its cause. No traversal of arbitrary object trees.
    for (let depth = 0; depth < 3 && current instanceof Error; depth++) {
      const status = (current as Error & { status?: unknown }).status
      if (typeof status === 'number' && Number.isInteger(status) && status >= 400 && status <= 599) {
        return {
          kind:
            status === 401 || status === 403
              ? 'authentication'
              : status === 429
                ? 'rateLimit'
                : status === 408 || status === 504
                  ? 'timeout'
                  : 'provider',
          httpStatus: status,
        }
      }
      switch (current.name) {
        case 'RequestConfigError':
        case 'ModelConfigError':
        case 'ValidationError':
        case 'EvaluationValidationError':
        case 'EvaluationModelError':
        case 'EvaluationTemplateError':
        case 'InitializationError':
        case 'ServiceDependencyError':
          kind = 'configuration'
          break
        case 'EvaluationParseError':
          kind = 'invalidResponse'
          break
        case 'TimeoutError':
        case 'APIConnectionTimeoutError':
          kind = 'timeout'
          break
        case 'APIConnectionError':
        case 'NetworkError':
          kind = 'connection'
          break
        case 'APIError':
          if (kind === 'unknown') kind = 'provider'
          break
      }
      current = current.cause
    }
  } catch {
    // Exotic Error getters must not break or disclose anything through the journal.
  }
  return { kind }
}

function isCancellation(error: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true
  try {
    return error instanceof Error && (error.name === 'AbortError' || error.name === 'APIUserAbortError')
  } catch {
    return false
  }
}

/**
 * Each app gets its own journal. No disk, preference, store, network or logger writes.
 * Runs are created only by these service wrappers; no arbitrary metadata/event payload API.
 */
export function createApiActivityJournal() {
  const runs = shallowRef<readonly ApiActivityRun[]>([])
  let nextId = 0
  const trimCompleted = (entries: readonly ApiActivityRun[]) => {
    let count = 0
    return entries.filter((run) => !run.terminal || ++count <= MAX_COMPLETED)
  }

  function start(method: ApiActivityMethod, operation = operationByMethod[method]): ActivityHandle {
    const id = ++nextId
    const startTime = performance.now()
    const elapsed = () => Math.max(0, Math.round(performance.now() - startTime))
    runs.value = trimCompleted([
      {
        id,
        method,
        operation,
        startedAt: Date.now(),
        providerDispatchCount: 0,
        events: [{ phase: 'started', elapsedMs: 0 }],
      },
      ...runs.value,
    ])
    const update = (transform: (run: ApiActivityRun) => ApiActivityRun) => {
      runs.value = trimCompleted(
        runs.value.map((run) => (run.id === id && !run.terminal ? transform(run) : run)),
      )
    }
    return {
      mark(phase) {
        update((run) => {
          const seen = run.events.some((event) => event.phase === phase)
          if (seen && phase !== 'providerDispatch') return run
          return {
            ...run,
            providerDispatchCount: run.providerDispatchCount + (phase === 'providerDispatch' ? 1 : 0),
            events: seen ? run.events : [...run.events, { phase, elapsedMs: elapsed() }],
          }
        })
      },
      tier(value) {
        if (['priority', 'fast', 'default', 'auto', 'scale', 'flex'].includes(value))
          update((run) => ({ ...run, serviceTier: value }))
      },
      finish(terminal, failure) {
        update((run) => ({
          ...run,
          terminal,
          ...(terminal === 'failed' && failure ? { failure } : {}),
          events: [...run.events, { phase: terminal, elapsedMs: elapsed() }],
        }))
      },
    }
  }

  const journal: ApiActivityJournal = {
    getRuns: () => runs.value,
    clearCompleted: () => {
      runs.value = runs.value.filter((run) => !run.terminal)
    },
  }

  const fail = (run: ActivityHandle, error: unknown, signal?: AbortSignal) =>
    isCancellation(error, signal) ? run.finish('cancelled') : run.finish('failed', classifyError(error))

  async function observePromise<T>(
    method: ApiActivityMethod,
    invoke: () => Promise<T>,
    operation?: ApiActivityOperation,
  ): Promise<T> {
    const run = start(method, operation)
    try {
      run.mark('serviceDispatch')
      const result = await invoke()
      run.finish('succeeded')
      return result
    } catch (error) {
      fail(run, error)
      throw error
    }
  }

  interface ObservableCallbacks<Args extends unknown[]> {
    signal?: AbortSignal
    onServiceTier?: (tier: string) => void
    onProviderDispatch?: () => void
    onToken: (token: string) => void
    onComplete: (...args: Args) => void | Promise<void>
    onError: (error: Error) => void
  }

  async function observeStream<Args extends unknown[], C extends ObservableCallbacks<Args>>(
    method: ApiActivityMethod,
    callbacks: C,
    invoke: (observed: C) => Promise<void>,
    operation?: ApiActivityOperation,
  ): Promise<void> {
    const run = start(method, operation)
    const aborted = () => run.finish('cancelled')
    const signal = callbacks.signal
    signal?.addEventListener('abort', aborted, { once: true })
    if (signal?.aborted) {
      aborted()
      signal.removeEventListener('abort', aborted)
      return
    }
    // Existing result/reasoning/tool callbacks retain their ordinary behavior. The journal
    // sees only the fact that a visible progress callback fired, never any of its arguments.
    let firstProgress = true
    try {
      run.mark('serviceDispatch')
      await invoke({
        ...callbacks,
        onServiceTier: (tier: string) => {
          run.tier(tier)
          callbacks.onServiceTier?.(tier)
        },
        onProviderDispatch: () => {
          run.mark('providerDispatch')
          callbacks.onProviderDispatch?.()
        },
        onToken: (token: string) => {
          if (firstProgress) {
            firstProgress = false
            run.mark('progress')
          }
          callbacks.onToken(token)
        },
        onComplete: (...args: Args) => {
          // A legacy IPC completion callback can omit its response. Do not mark
          // an empty, progress-free callback as a delivered result.
          run.finish(!firstProgress || args[0] !== undefined ? 'succeeded' : 'unconfirmed')
          return callbacks.onComplete(...args)
        },
        onError: (error: Error) => {
          fail(run, error, signal)
          callbacks.onError(error)
        },
      })
      // A fulfilled service promise without onComplete does not prove a successful result.
      run.finish(signal?.aborted ? 'cancelled' : 'unconfirmed')
    } catch (error) {
      fail(run, error, signal)
      throw error
    } finally {
      signal?.removeEventListener('abort', aborted)
    }
  }

  const promptStream = (
    method: ApiActivityMethod,
    callbacks: StreamHandlers,
    invoke: (observed: StreamHandlers) => Promise<void>,
  ) => observeStream<[response?: LLMResponse], StreamHandlers>(method, callbacks, invoke)
  const evaluationStream = (
    callbacks: EvaluationStreamHandlers,
    invoke: (observed: EvaluationStreamHandlers) => Promise<void>,
    operation: ApiActivityOperation,
  ) =>
    observeStream<Parameters<EvaluationStreamHandlers['onComplete']>, EvaluationStreamHandlers>(
      'evaluateStream',
      callbacks,
      invoke,
      operation,
    )

  function observePromptService(service: IPromptService): IPromptService {
    return {
      optimizePrompt: (request) => observePromise('optimizePrompt', () => service.optimizePrompt(request)),
      optimizeMessage: (request) => observePromise('optimizeMessage', () => service.optimizeMessage(request)),
      iteratePrompt: (...args) => observePromise('iteratePrompt', () => service.iteratePrompt(...args)),
      optimizePromptStream: (request, callbacks) =>
        promptStream('optimizePromptStream', callbacks, (observed) =>
          service.optimizePromptStream(request, observed),
        ),
      optimizeMessageStream: (request, callbacks) =>
        promptStream('optimizeMessageStream', callbacks, (observed) =>
          service.optimizeMessageStream(request, observed),
        ),
      iteratePromptStream: (original, optimized, input, model, callbacks, template, context) =>
        promptStream('iteratePromptStream', callbacks, (observed) =>
          service.iteratePromptStream(original, optimized, input, model, observed, template, context),
        ),
      testPrompt: (...args) => service.testPrompt(...args),
      testPromptStream: (...args) => service.testPromptStream(...args),
      testCustomConversationStream: (...args) => service.testCustomConversationStream(...args),
      getHistory: () => service.getHistory(),
      getIterationChain: (id) => service.getIterationChain(id),
    }
  }

  function observeEvaluationService(service: IEvaluationService): IEvaluationService {
    return {
      evaluate: (request) =>
        observePromise('evaluate', () => service.evaluate(request), evaluationOperation(request)),
      evaluateStream: (request, callbacks) =>
        evaluationStream(
          callbacks,
          (observed) => service.evaluateStream(request, observed),
          evaluationOperation(request),
        ),
    }
  }

  return { journal, observePromptService, observeEvaluationService }
}
