import ruRU from '../../i18n/locales/ru-RU'
import type { EvaluationPromptRef, StructuredCompareRole } from '@prompt-optimizer/core'

export type CompareUiTranslator = (key: string, params?: Record<string, unknown>) => string

export type CompareRoleUiEntry = {
  effectiveRole?: StructuredCompareRole
  roleSource?: 'auto' | 'manual'
  staleManualRole?: StructuredCompareRole
  workspaceChangedManualRole?: StructuredCompareRole
}

export type CompareRoleReasonCandidate<Id extends string = string> = {
  id: Id
  promptRef: EvaluationPromptRef
  promptText?: string
  modelKey?: string
}

export const PRIMARY_COMPARE_ROLES: StructuredCompareRole[] = ['target', 'baseline', 'reference', 'replica']

export const SECONDARY_COMPARE_ROLES: StructuredCompareRole[] = ['referenceBaseline', 'auxiliary']

const UNIQUE_COMPARE_ROLE_SET = new Set<StructuredCompareRole>([
  'target',
  'baseline',
  'reference',
  'referenceBaseline',
  'replica',
])

export const COMPARE_PAIR_PREVIEW_ORDER = [
  'targetBaseline',
  'targetReference',
  'referenceBaseline',
  'targetReplica',
] as const

type ComparePairPreviewKey = (typeof COMPARE_PAIR_PREVIEW_ORDER)[number]

const normalizeInlineText = (value: string | undefined): string => (value || '').replace(/\s+/gu, ' ').trim()

// The interface uses Russian as its fallback locale. Keep this pure helper
// useful also for callers whose translator cannot resolve a comparison key.
export const translateCompareLabel = (
  t: CompareUiTranslator,
  key: string,
  params?: Record<string, unknown>,
  fallback: string = key,
): string => {
  const translated = t(key, params)
  if (translated !== key) return translated
  let value: unknown = ruRU
  for (const segment of key.split('.')) {
    if (value === null || typeof value !== 'object' || !Object.hasOwn(value, segment)) return fallback
    value = (value as Record<string, unknown>)[segment]
  }
  if (typeof value !== 'string') return fallback
  return params
    ? value.replace(/\{([A-Za-z0-9_]+)\}/g, (match, name: string) =>
        Object.hasOwn(params, name) ? String(params[name]) : match,
      )
    : value
}

export const getCompareRoleLabel = (t: CompareUiTranslator, role: StructuredCompareRole): string =>
  translateCompareLabel(t, `evaluation.compareShared.roleValues.${role}`, undefined, role)

export const getCompareRoleDescription = (t: CompareUiTranslator, role: StructuredCompareRole): string =>
  translateCompareLabel(t, `evaluation.compareShared.roleDescriptions.${role}`)

export const getCompareModeLabel = (t: CompareUiTranslator, mode: 'structured' | 'generic'): string =>
  translateCompareLabel(t, `evaluation.compareShared.modeValues.${mode}`)

export const getCompareRecommendationLabel = (
  t: CompareUiTranslator,
  recommendation: 'continue' | 'stop' | 'review',
): string => translateCompareLabel(t, `evaluation.compareShared.recommendationValues.${recommendation}`)

export const getCompareRoleTagType = (
  role?: StructuredCompareRole,
): 'success' | 'warning' | 'error' | 'info' | 'default' => {
  switch (role) {
    case 'target':
      return 'success'
    case 'reference':
      return 'info'
    case 'referenceBaseline':
      return 'warning'
    case 'replica':
      return 'info'
    default:
      return 'default'
  }
}

export const buildCompareToolbarStatus = (
  t: CompareUiTranslator,
  needsTargetSelection: boolean,
  needsManualReview: boolean,
): { label: string; type: 'warning' | 'info' } | null => {
  if (needsTargetSelection) {
    return {
      label: translateCompareLabel(t, 'evaluation.compareShared.status.needTarget'),
      type: 'warning',
    }
  }

  if (needsManualReview) {
    return {
      label: translateCompareLabel(t, 'evaluation.compareShared.status.needReview'),
      type: 'warning',
    }
  }

  return null
}

export const buildCompareRoleAssignmentSummary = (
  t: CompareUiTranslator,
  role: StructuredCompareRole | undefined,
  source: 'auto' | 'manual' | undefined,
): string => {
  if (!role) {
    return translateCompareLabel(t, 'evaluation.compareShared.assignment.unassigned')
  }

  const roleLabel = getCompareRoleLabel(t, role)
  if (source === 'manual') {
    return translateCompareLabel(t, 'evaluation.compareShared.assignment.manual', { role: roleLabel })
  }

  return translateCompareLabel(t, 'evaluation.compareShared.assignment.auto', { role: roleLabel })
}

export const buildCompareRoleTooltipCopy = (
  t: CompareUiTranslator,
  entry: CompareRoleUiEntry,
): {
  label: string
  description: string
  source: string
  warning: string | null
  action: string
} | null => {
  const effectiveRole =
    entry.effectiveRole && entry.effectiveRole !== 'auxiliary' ? entry.effectiveRole : null
  const unresolved = !effectiveRole

  const label = unresolved
    ? translateCompareLabel(t, 'evaluation.compareShared.unresolved.label')
    : getCompareRoleLabel(t, effectiveRole)

  const description = unresolved
    ? translateCompareLabel(t, 'evaluation.compareShared.unresolved.description')
    : getCompareRoleDescription(t, effectiveRole)

  const source = unresolved
    ? translateCompareLabel(t, 'evaluation.compareShared.unresolved.source')
    : entry.roleSource === 'manual'
      ? translateCompareLabel(t, 'evaluation.compareShared.roleSource.manual')
      : translateCompareLabel(t, 'evaluation.compareShared.roleSource.auto')

  const warning = entry.workspaceChangedManualRole
    ? translateCompareLabel(t, 'evaluation.compareShared.review.workspaceChanged')
    : null

  const action = translateCompareLabel(t, 'evaluation.compareShared.roleAction')

  return {
    label,
    description,
    source,
    warning,
    action,
  }
}

export const isUniqueCompareRole = (role: StructuredCompareRole | undefined): boolean =>
  !!role && UNIQUE_COMPARE_ROLE_SET.has(role)

export const applyCompareManualRoleSelection = <Id extends string = string>(
  selectedRoles: Partial<Record<Id, StructuredCompareRole>>,
  params: {
    entryId: Id
    nextRole?: StructuredCompareRole
    suggestedRole?: StructuredCompareRole
  },
): Partial<Record<Id, StructuredCompareRole>> => {
  const nextSelectedRoles = { ...selectedRoles }

  if (isUniqueCompareRole(params.nextRole)) {
    Object.entries(nextSelectedRoles).forEach(([snapshotId, role]) => {
      if (snapshotId !== params.entryId && role === params.nextRole) {
        delete nextSelectedRoles[snapshotId as Id]
      }
    })
  }

  if (!params.nextRole || params.nextRole === params.suggestedRole) {
    delete nextSelectedRoles[params.entryId]
    return nextSelectedRoles
  }

  nextSelectedRoles[params.entryId] = params.nextRole
  return nextSelectedRoles
}

export const buildComparePairPreviewEntries = (
  t: CompareUiTranslator,
  enabledPairs: Iterable<ComparePairPreviewKey>,
): Array<{
  key: ComparePairPreviewKey
  enabled: boolean
  label: string
}> => {
  const enabledPairSet = new Set(enabledPairs)

  return COMPARE_PAIR_PREVIEW_ORDER.map((pairKey) => ({
    key: pairKey,
    enabled: enabledPairSet.has(pairKey),
    label: translateCompareLabel(t, `evaluation.compareConfig.pairValues.${pairKey}`, undefined, pairKey),
  }))
}

export const buildCompareRoleSuggestionReason = (
  t: CompareUiTranslator,
  params: {
    candidate: CompareRoleReasonCandidate
    suggestedRole?: StructuredCompareRole
    candidates: CompareRoleReasonCandidate[]
    snapshotRoles: Record<string, StructuredCompareRole | undefined>
  },
): string => {
  const { candidate, suggestedRole, candidates, snapshotRoles } = params
  const workspaceCandidates = candidates.filter((entry) => entry.promptRef.kind === 'workspace')

  const findCandidateByRole = (role: StructuredCompareRole): CompareRoleReasonCandidate | undefined =>
    candidates.find((entry) => snapshotRoles[entry.id] === role)

  const targetCandidate = findCandidateByRole('target')
  const referenceCandidate = findCandidateByRole('reference')
  const normalizedCandidatePrompt = normalizeInlineText(candidate.promptText)
  const normalizedTargetPrompt = normalizeInlineText(targetCandidate?.promptText)
  const normalizedReferencePrompt = normalizeInlineText(referenceCandidate?.promptText)
  const normalizedCandidateModel = (candidate.modelKey || '').trim()
  const normalizedTargetModel = (targetCandidate?.modelKey || '').trim()
  const normalizedReferenceModel = (referenceCandidate?.modelKey || '').trim()

  switch (suggestedRole) {
    case 'target':
      if (candidate.promptRef.kind === 'workspace' && workspaceCandidates.length === 1) {
        return translateCompareLabel(t, 'evaluation.compareConfig.suggestionReasons.target.uniqueWorkspace')
      }

      return translateCompareLabel(t, 'evaluation.compareConfig.suggestionReasons.target.workspace')
    case 'baseline':
      if (candidate.promptRef.dynamicAlias === 'previous') {
        return translateCompareLabel(t, 'evaluation.compareConfig.suggestionReasons.baseline.dynamicPrevious')
      }

      if (
        normalizedCandidateModel &&
        normalizedCandidateModel === normalizedTargetModel &&
        normalizedCandidatePrompt !== normalizedTargetPrompt
      ) {
        return translateCompareLabel(
          t,
          'evaluation.compareConfig.suggestionReasons.baseline.sameModelDifferentPrompt',
        )
      }

      break
    case 'reference':
      if (
        normalizedCandidateModel &&
        normalizedCandidateModel !== normalizedTargetModel &&
        normalizedCandidatePrompt === normalizedTargetPrompt
      ) {
        return translateCompareLabel(
          t,
          'evaluation.compareConfig.suggestionReasons.reference.samePromptDifferentModel',
        )
      }

      if (normalizedCandidateModel && normalizedCandidateModel !== normalizedTargetModel) {
        return translateCompareLabel(t, 'evaluation.compareConfig.suggestionReasons.reference.differentModel')
      }

      break
    case 'referenceBaseline':
      if (
        normalizedCandidateModel &&
        normalizedCandidateModel === normalizedReferenceModel &&
        normalizedCandidatePrompt !== normalizedReferencePrompt
      ) {
        return translateCompareLabel(
          t,
          'evaluation.compareConfig.suggestionReasons.referenceBaseline.sameModelDifferentPrompt',
        )
      }

      break
    case 'replica':
      if (
        candidate.promptRef.dynamicAlias === 'previous' &&
        normalizedCandidatePrompt === normalizedTargetPrompt
      ) {
        return translateCompareLabel(
          t,
          'evaluation.compareConfig.suggestionReasons.replica.previousMatchesWorkspace',
        )
      }

      if (
        normalizedCandidateModel &&
        normalizedCandidateModel === normalizedTargetModel &&
        normalizedCandidatePrompt === normalizedTargetPrompt
      ) {
        return translateCompareLabel(
          t,
          'evaluation.compareConfig.suggestionReasons.replica.samePromptAsTarget',
        )
      }

      break
    case 'auxiliary':
      return translateCompareLabel(t, 'evaluation.compareConfig.suggestionReasons.auxiliary.default')
  }

  return translateCompareLabel(t, 'evaluation.compareConfig.suggestionReasons.default')
}
