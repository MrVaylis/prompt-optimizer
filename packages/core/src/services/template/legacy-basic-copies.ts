import { hashText } from '../../utils/portable-crypto'
import type { Template } from './types'

/** Content fingerprints of the three exact, previously distributed Russian
 * mirror copies. A custom edit, name, or different message shape must never
 * be treated as an obsolete mirror. */
const legacy = [
  {
    id: 'user-prompt-basic',
    names: ['Basic Optimization (RU)', 'Базовая оптимизация (RU)'],
    digest: '391f2530fdefaa733a91bb576053195c5ac6f5cfcbfd1f771cdb926f8890e922',
  },
  {
    id: 'user-prompt-professional',
    names: ['Professional Optimization (RU)', 'Профессиональная оптимизация (RU)'],
    digest: '29906883778841a4cb58e124d0b57a303966c87a46bd3c4d04fbfa79de6754f4',
  },
  {
    id: 'user-prompt-planning',
    names: ['Step-by-Step Planning (RU)', 'Пошаговое планирование (RU)'],
    digest: 'd699d418c0508fde42e57defc66e5636cc928e0725911a3dd2f2c61f1e5068bb',
  },
]

export function collapseLegacyBasicCopies(templates: Template[]): Template[] {
  const aliases = new Map<string, string[]>()
  const matchingIds = new Set(
    templates.filter((t) => t.isBuiltin && t.metadata.language === 'en').map((t) => t.id),
  )
  const selectable = templates.filter((template) => {
    if (template.isBuiltin || !Array.isArray(template.content)) return true
    if (
      template.content.some((message) =>
        Object.keys(message).some((key) => key !== 'role' && key !== 'content'),
      )
    )
      return true
    const match = legacy.find(
      (item) =>
        matchingIds.has(item.id) &&
        item.names.includes(template.name) &&
        item.digest ===
          hashText(
            JSON.stringify(
              (template.content as { role: string; content: string }[]).map(({ role, content }) => ({
                role,
                content,
              })),
            ),
          ),
    )
    if (!match) return true
    const ids = aliases.get(match.id) || []
    ids.push(template.id)
    aliases.set(match.id, ids)
    return false
  })
  // Only the visible list is canonicalized. Storage, import/export, and
  // historical references still see the original user template and its ID.
  return selectable.map((template) => {
    const ids = aliases.get(template.id)
    return ids?.length
      ? { ...template, metadata: { ...template.metadata, supersededSelectionIds: ids } }
      : template
  })
}
