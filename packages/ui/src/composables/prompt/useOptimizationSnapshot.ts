import { watch } from 'vue'
import type { ConversationMessage } from '@prompt-optimizer/core'

/** Invalidate monotonically, even when a user changes a source and restores it. */
export function watchOptimizationGuard(matches: () => boolean, invalidate: () => void) {
  let invalidated = !matches()
  const stop = watch(
    matches,
    (current) => {
      if (!current && !invalidated) {
        invalidated = true
        invalidate()
      }
    },
    { flush: 'sync' },
  )
  return { isCurrent: () => !invalidated && matches(), stop }
}

export function sameOptimizationSource(read: () => readonly unknown[]) {
  const snapshot = read()
  return () => {
    const current = read()
    return current.length === snapshot.length && current.every((value, i) => value === snapshot[i])
  }
}

export async function buildOptimizedConversationSnapshot(
  messages: ConversationMessage[],
  targetMessageId: string,
  completed: string,
  chainMap: Map<string, string>,
  getAppliedVersion: (id: string, chainId: string, content: string, original?: string) => Promise<number>,
) {
  return Promise.all(
    messages.map(async (message) => {
      const chainId = message.id ? chainMap.get(message.id) : undefined
      const target = message.id === targetMessageId
      const appliedVersion = target
        ? 1
        : chainId && message.id
          ? await getAppliedVersion(message.id, chainId, message.content, message.originalContent)
          : 0
      return {
        id: message.id || '',
        role: message.role,
        content: target ? completed : message.content,
        originalContent: message.originalContent,
        chainId,
        appliedVersion,
      }
    }),
  )
}
