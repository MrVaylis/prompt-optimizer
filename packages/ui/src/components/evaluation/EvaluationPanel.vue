<template>
  <NDrawer
    :show="show"
    width="min(840px, 100vw)"
    placement="right"
    :show-mask="!nonModal"
    :trap-focus="!nonModal"
    :block-scroll="!nonModal"
    :on-update:show="handleUpdateShow"
    data-testid="evaluation-panel-drawer"
  >
    <NDrawerContent ref="drawerContent" :title="panelTitle" closable>
      <!-- 加载状态 -->
      <template v-if="isEvaluating">
        <div class="evaluation-loading">
          <NSpin size="large" />
          <NText depth="3" class="loading-text">{{ t('evaluation.loading') }}</NText>
          <NText v-if="previousAssessment" data-testid="previous-rating-loading">
            {{ t('qualityReview.previousRating') }}: {{ previousAssessment.score.overall }}
          </NText>
          <ul
            v-if="previousAssessment?.score.dimensions.length"
            :aria-label="t('qualityReview.previousRating')"
            class="previous-dimensions-loading"
            data-testid="previous-dimensions-loading"
          >
            <li v-for="dim in previousAssessment.score.dimensions" :key="dim.key">
              {{ evaluationDimensionLabel(dim, t, te) }}: {{ dim.score }}
            </li>
          </ul>
          <!-- 流式内容预览 -->
          <NButton
            v-if="outputRecord"
            size="small"
            data-testid="evaluation-panel-stop"
            @click="getOutputDocument(outputRecord)?.interrupt()"
            >{{ t('common.outputStop') }}</NButton
          >
          <div v-if="submittedPrompt || streamContent || outputRecord" class="stream-preview">
            <NText depth="3" class="stream-label">{{ t('evaluation.analyzing') }}</NText>
            <pre
              v-if="submittedPrompt"
              class="submitted-prompt"
              data-testid="analysis-submitted-prompt"
              :aria-label="t('sessions.submitted')"
              >{{ analysisPreview(submittedPrompt) }}</pre
            >
            <OutputSourceView
              :document="getOutputDocument(outputRecord)"
              :content="streamContent"
              class="stream-source"
            />
          </div>
        </div>
      </template>

      <!-- 错误状态 -->
      <template v-else-if="error && !previousAssessment">
        <NResult status="error" :title="t('evaluation.error.title')">
          <template #default>
            <NText depth="3">{{ error }}</NText>
          </template>
          <template #footer>
            <NButton :disabled="isActionDisabled" @click="handleRetry">{{ t('common.retry') }}</NButton>
          </template>
        </NResult>
      </template>

      <!-- 评估结果 -->
      <div v-else-if="result || previousAssessment" class="evaluation-results-body">
        <NScrollbar class="evaluation-results">
          <div class="evaluation-sections">
            <div v-if="previousAssessment" role="status" class="previous-diagnosis-notice" data-testid="previous-diagnosis-notice">
              {{ t('qualityReview.previousDiagnosis') }}
            </div>
            <NAlert v-if="error" type="error" :show-icon="false">{{ error }}</NAlert>
            <NAlert v-if="stale && !previousAssessment" type="info" :show-icon="false" :bordered="false" class="stale-alert">
              {{ staleMessage || t('evaluation.stale.default') }}
            </NAlert>
            <NAlert
              v-if="evaluationDisableMessage"
              type="warning"
              :show-icon="false"
              :bordered="false"
              class="stale-alert"
            >
              {{ evaluationDisableMessage }}
            </NAlert>

            <!-- 总分展示 -->
            <div
              v-if="displayedScore !== null"
              class="score-section"
              :class="previousAssessment ? 'score-section--previous' : scoreLevelClass"
              :style="previousAssessment ? undefined : scoreStyle(actualScoreLevel)"
            >
              <div class="overall-score">
                <span class="score-label">{{ t(previousAssessment ? 'qualityReview.previousRating' : 'evaluation.overallScore') }}</span>
                <strong class="score-value">{{ displayedScore }}</strong>
              </div>
              <span v-if="!previousAssessment && scoreLevelText" class="score-level-text">{{ scoreLevelText }}</span>
            </div>

            <NCard
              v-if="displaySummaryText"
              size="small"
              class="evaluation-summary"
              data-testid="evaluation-panel-summary-card"
            >
              <NText>{{ displaySummaryText }}</NText>
            </NCard>

            <NCard
              v-if="compareDecisionSummary"
              class="evaluation-advice"
              size="small"
              data-testid="evaluation-panel-compare-decision"
            >
              <NSpace vertical :size="12">
                <div class="compare-section-header">
                  <div class="compare-section-header__main">
                    <NText strong>{{ tOr('evaluation.compareSummary.decision.title') }}</NText>
                    <NTooltip
                      trigger="hover"
                      :theme-overrides="tooltipThemeOverrides"
                      :overlay-style="tooltipOverlayStyle"
                      :content-style="tooltipContentStyle"
                    >
                      <template #trigger>
                        <NTag size="small" :type="compareDecisionSummary.recommendationType" round>
                          {{ compareDecisionSummary.recommendationLabel }}
                        </NTag>
                      </template>
                      <span>{{ compareDecisionSummary.headline }}</span>
                    </NTooltip>
                  </div>
                  <CompareHelpButton />
                </div>

                <NSpace
                  v-if="hasCompareMetadata"
                  class="compare-context-strip"
                  data-testid="evaluation-panel-compare-context"
                >
                  <NTag
                    v-if="shouldShowCompareModeChip"
                    size="small"
                    type="default"
                    round
                    data-testid="evaluation-panel-compare-mode-value"
                  >
                    {{ formatCompareMode(compareMode) }}
                  </NTag>
                  <div
                    v-if="compareSnapshotDisplayEntries.length"
                    class="compare-role-inline-list"
                    data-testid="evaluation-panel-compare-context-roles"
                  >
                    <div
                      v-for="entry in compareSnapshotDisplayEntries"
                      :key="entry.snapshotId"
                      class="compare-role-inline-item"
                      :class="{
                        'compare-role-inline-item--target': entry.role === 'target',
                      }"
                    >
                      <NText depth="3" class="compare-role-inline-label">{{ entry.label }}</NText>
                      <NTag size="small" :type="entry.role === 'target' ? 'success' : 'default'" round>
                        {{ entry.snapshotId.toUpperCase() }}
                      </NTag>
                    </div>
                  </div>
                </NSpace>

                <NText
                  v-if="compareSecondaryHeadline"
                  depth="3"
                  class="compare-decision-subheadline"
                  data-testid="evaluation-panel-compare-secondary-headline"
                >
                  {{ compareSecondaryHeadline }}
                </NText>

                <NSpace
                  v-if="compareDecisionSummary.signalChips.length"
                  :size="6"
                  class="compare-decision-signals"
                >
                  <NTag
                    v-for="chip in compareDecisionSummary.signalChips"
                    :key="chip.key"
                    size="small"
                    :type="chip.type"
                    round
                  >
                    {{ chip.label }}: {{ chip.value }}
                  </NTag>
                </NSpace>

                <div v-if="compareReasonCards.length && activeCompareReasonCard" class="compare-focus-block">
                  <div class="compare-focus-tabs">
                    <NButton
                      v-for="card in compareReasonCards"
                      :key="card.key"
                      size="small"
                      :type="card.key === activeCompareReasonCard.key ? 'primary' : 'default'"
                      :quaternary="card.key !== activeCompareReasonCard.key"
                      class="compare-focus-tab"
                      @click="activeCompareReasonKey = card.key"
                    >
                      <span class="compare-focus-tab__title">{{ card.title }}</span>
                    </NButton>
                  </div>

                  <div class="compare-focus-panel">
                    <NText class="compare-focus-panel__body">
                      {{ activeCompareReasonCard.body }}
                    </NText>
                  </div>
                </div>
              </NSpace>
            </NCard>

            <NCard
              v-if="!compareDecisionSummary && hasCompareMetadata"
              :title="tOr('evaluation.compareSummary.advanced.title')"
              size="small"
              data-testid="evaluation-panel-compare-metadata"
            >
              <NSpace vertical :size="12">
                <div class="compare-context-strip" data-testid="evaluation-panel-compare-metadata-context">
                  <NTag
                    v-if="shouldShowCompareModeChip"
                    size="small"
                    type="default"
                    round
                    data-testid="evaluation-panel-compare-metadata-mode"
                  >
                    {{ formatCompareMode(compareMode) }}
                  </NTag>
                  <div
                    v-if="compareSnapshotDisplayEntries.length"
                    class="compare-role-inline-list"
                    data-testid="evaluation-panel-compare-metadata-roles"
                  >
                    <div
                      v-for="entry in compareSnapshotDisplayEntries"
                      :key="entry.snapshotId"
                      class="compare-role-inline-item"
                      :class="{
                        'compare-role-inline-item--target': entry.role === 'target',
                      }"
                    >
                      <NText depth="3" class="compare-role-inline-label">{{ entry.label }}</NText>
                      <NTag size="small" :type="entry.role === 'target' ? 'success' : 'default'" round>
                        {{ entry.snapshotId.toUpperCase() }}
                      </NTag>
                    </div>
                  </div>
                </div>
              </NSpace>
            </NCard>

            <!-- 四维度分数 -->
            <NCard
              v-if="displayedAssessment?.score.dimensions.length"
              :title="t('evaluation.dimensions')"
              size="small"
              :data-testid="previousAssessment ? 'previous-dimensions' : 'current-dimensions'"
            >
              <NSpace vertical :size="12">
                <div
                  v-for="dim in displayedAssessment.score.dimensions"
                  :key="dim.key"
                  class="dimension-item"
                  :class="getDimensionScoreClass(dim.score)"
                  :style="scoreStyle(calculateScoreLevel(dim.score))"
                >
                  <div class="dimension-header">
                    <NText>{{ evaluationDimensionLabel(dim, t, te) }}</NText>
                    <NText class="dimension-score">{{ dim.score }}</NText>
                  </div>
                  <NProgress
                    :percentage="dim.score"
                    :status="getDimensionStatus(dim.score)"
                    :show-indicator="false"
                    :height="5"
                    color="var(--score-color)"
                    rail-color="var(--ui-surface-muted)"
                  />
                </div>
              </NSpace>
            </NCard>

            <!-- 精准修复（patchPlan） -->
            <NCard v-if="pendingPatches.length > 0" :title="t('evaluation.diagnose.title')" size="small">
              <div class="diagnostic-list" role="list">
                <div
                  v-for="{ operation: op, key } in pendingPatches"
                  :key="key"
                  class="diagnostic-row"
                  role="listitem"
                  data-testid="diagnostic-patch-item"
                >
                  <div class="patch-item">
                    <div class="patch-header">
                      <NTag :type="getOperationType(op.op)" size="tiny">
                        {{ getOperationLabel(op.op) }}
                      </NTag>
                      <NTag
                        v-if="op.occurrence !== undefined"
                        size="tiny"
                        :bordered="false"
                        >{{ t('evaluation.diagnose.occurrence', { occurrence: op.occurrence }) }}</NTag
                      >
                      <NText class="patch-instruction">{{ op.instruction }}</NText>
                    </div>
                    <div class="patch-diff-inline">
                      <InlineDiff :old-text="op.oldText" :new-text="op.newText" />
                    </div>
                    <NButton
                      size="tiny"
                      type="primary"
                      v-if="!readonlyTarget || canApplyPatch"
                      class="patch-apply-btn"
                      :disabled="isActionDisabled || canApplyPatch?.(op) === false"
                      :title="canApplyPatch?.(op) === false ? t('toast.warning.patchApplyFailed') : undefined"
                      @click="handleApplyPatchLocal(op)"
                    >
                      {{ t('evaluation.diagnose.replaceNow') }}
                    </NButton>
                  </div>
                </div>
              </div>
            </NCard>

            <!-- 改进建议 -->
            <NCard
              v-if="result && result.improvements && result.improvements.length > 0"
              :title="t('evaluation.improvements')"
              size="small"
            >
              <NList>
                <NListItem v-for="(item, index) in result.improvements" :key="index">
                  <div class="improvement-item">
                    <NText type="info" class="improvement-text">{{ item }}</NText>
                    <NButton v-if="!readonlyTarget" size="tiny" type="primary" @click="handleApplyImprovement(item)">
                      {{ t('evaluation.applyToIterate') }}
                    </NButton>
                  </div>
                </NListItem>
              </NList>
            </NCard>

            <!-- 反馈输入（可选） -->
            <NCard v-if="currentType" size="small" class="feedback-section">
              <template #header>
                <NSpace align="center" :size="8">
                  <span class="feedback-card-title">{{ t('evaluation.feedbackTitle') }}</span>
                  <NTag size="small" round :bordered="false" type="default" class="optional-tag">
                    {{ t('evaluation.optional') }}
                  </NTag>
                </NSpace>
              </template>
              <FeedbackEditor v-model="feedbackDraft" :show-actions="false" :disabled="isActionDisabled" />
            </NCard>
          </div>
        </NScrollbar>
      </div>

      <!-- 空状态 -->
      <template v-else>
        <NSpace vertical :size="12" class="evaluation-actions">
          <NAlert
            v-if="evaluationDisableMessage"
            type="warning"
            :show-icon="false"
            :bordered="false"
            class="stale-alert"
          >
            {{ evaluationDisableMessage }}
          </NAlert>
          <NEmpty :description="t('evaluation.noResult')">
            <template #icon>
              <NIcon :size="48" :depth="3" aria-hidden="true">
                <ChartBar />
              </NIcon>
            </template>
          </NEmpty>

          <NCard v-if="currentType" size="small" class="feedback-section">
            <template #header>
              <NSpace align="center" :size="8">
                <span class="feedback-card-title">{{ t('evaluation.feedbackTitle') }}</span>
                <NTag size="small" round :bordered="false" type="default" class="optional-tag">
                  {{ t('evaluation.optional') }}
                </NTag>
              </NSpace>
            </template>
            <FeedbackEditor v-model="feedbackDraft" :show-actions="false" :disabled="isActionDisabled" />
          </NCard>
        </NSpace>
      </template>

      <!-- 底部操作栏 -->
      <template #footer>
        <EvaluationPanelFooter
          :clearable="(!!result || !!previousAssessment) && !(readonlyTarget && stale)"
          :show-rewrite="canShowRewriteAction"
          :rewrite-soft="rewriteButtonIsSoft"
          :rewrite-disabled="isRewriteDisabled"
          :rewrite-hint="rewriteHintMessage"
          :rewrite-label="rewriteButtonLabel"
          :can-evaluate="!!currentType"
          :evaluate-disabled="isActionDisabled"
          :evaluating="isEvaluating"
          :evaluation-disable-message="evaluationDisableMessage"
          @clear="handleClear"
          @rewrite="handleRewriteFromEvaluation"
          @evaluate="handleReEvaluateClick"
          @close="handleClose"
        />
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<script setup lang="ts">
import { analysisPreview } from '../../utils/analysis-preview'
import { translateCompareLabel } from './compare-ui'
import { localizeRewriteReason } from './rewrite-hints'
import EvaluationPanelFooter from './EvaluationPanelFooter.vue'
import { computed, onBeforeUnmount, onMounted, ref, watch, watchPostEffect } from 'vue'
import OutputSourceView from '../OutputSourceView.vue'
import { getOutputDocument, type OutputRecord } from '../../utils/output-document'
import { useI18n } from 'vue-i18n'
import { evaluationDimensionLabel } from '../../utils/evaluation-dimension-label'
import { calculateScoreLevel, scorePresentation, scoreStyle, scoreLevelLabel } from './scorePresentation'
import { usePreviousDiagnosis } from '../../composables/prompt/useBasicPatchReview'
import { usePendingDiagnosticPatches } from '../../composables/prompt/usePatchVisibility'
import {
  NDrawer,
  NDrawerContent,
  NSpace,
  NCard,
  NText,
  NButton,
  NIcon,
  NProgress,
  NResult,
  NSpin,
  NScrollbar,
  NEmpty,
  NAlert,
  NList,
  NListItem,
  NTag,
  NTooltip,
} from 'naive-ui'
import { ChartNoAxesColumnIncreasing as ChartBar } from '@lucide/vue'
import type { EvaluationResponse, EvaluationType, PatchOperation } from '@prompt-optimizer/core'
import {
  getCompareEvaluationMetadata,
  getCompareInsights,
} from '../../composables/prompt/compareResultMetadata'
import InlineDiff from './InlineDiff.vue'
import FeedbackEditor from './FeedbackEditor.vue'
import CompareHelpButton from './CompareHelpButton.vue'
import { useTooltipTheme } from '../../composables/ui/useTooltipTheme'

type CompareDecisionSummary = {
  recommendation: 'continue' | 'stop' | 'review'
  recommendationLabel: string
  recommendationType: 'success' | 'warning' | 'error' | 'info' | 'default'
  headline: string
  signalChips: Array<{
    key: string
    label: string
    value: string
    type: 'success' | 'warning' | 'error' | 'info' | 'default'
  }>
}

type CompareReasonCard = {
  key: string
  title: string
  body: string
}

// Props
const props = defineProps<{
  show: boolean
  nonModal?: boolean
  isEvaluating: boolean
  currentType: EvaluationType | null
  result: EvaluationResponse | null
  submittedPrompt?: string
  streamContent: string
  outputRecord?: OutputRecord
  error: string | null
  scoreLevel: 'excellent' | 'good' | 'acceptable' | 'poor' | 'very-poor' | null
  stale?: boolean
  staleMessage?: string
  disableEvaluate?: boolean
  disableEvaluateReason?: string
  readonlyTarget?: boolean
  canApplyPatch?: (operation: PatchOperation) => boolean
  canRewriteFromEvaluation?: boolean
  rewriteRecommendation?: 'skip' | 'minor-rewrite' | 'rewrite' | null
  rewriteReasons?: string[]
}>()

// Emits
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void
  (e: 'clear'): void
  (e: 'retry'): void
  (e: 're-evaluate'): void
  (e: 'evaluate-with-feedback', payload: { feedback: string }): void
  (e: 'apply-local-patch', payload: { operation: PatchOperation }): void
  (
    e: 'apply-improvement',
    payload: {
      improvement: string
      type: EvaluationType
    },
  ): void
  (
    e: 'rewrite-from-evaluation',
    payload: {
      result: EvaluationResponse
      type: EvaluationType
    },
  ): void
}>()

const { t, te } = useI18n()
const carried = usePreviousDiagnosis()
const previousDiagnosis = computed(() =>
  !props.readonlyTarget && carried.value?.type === props.currentType ? (carried.value?.operations ?? []) : [],
)
const previousAssessment = computed(() =>
  !props.readonlyTarget && !props.result && carried.value?.type === props.currentType ? carried.value?.result : undefined,
)
const displayedAssessment = computed(() => props.result ?? previousAssessment.value)
const displayedScore = computed(() => displayedAssessment.value?.score.overall ?? null)
const pendingPatches = usePendingDiagnosticPatches(() => props.result?.patchPlan ?? previousDiagnosis.value)
const drawerContent = ref<InstanceType<typeof NDrawerContent> | null>(null)
// The upstream BaseClose has a hardcoded English label and no label prop.
watchPostEffect(() => {
  const name = t('common.close')
  if (!props.show) return
  const root = drawerContent.value?.$el as HTMLElement | undefined
  root?.querySelector(':scope > .n-drawer-header > .n-drawer-header__close')?.setAttribute('aria-label', name)
  root?.closest('[role="dialog"]')?.setAttribute('aria-modal', String(!props.nonModal))
})

// Naive's non-modal drawer has no focus trap, and consequently no Escape hook.
// Leave Escape to a modal above it (e.g. the parallel comparison).
function closeNonModalOnEscape(event: KeyboardEvent) {
  if (!props.show || !props.nonModal || event.key !== 'Escape' || event.defaultPrevented) return
  if (event.target instanceof Element && event.target.closest('.n-modal')) return
  emit('update:show', false)
}
onMounted(() => window.addEventListener('keydown', closeNonModalOnEscape))
onBeforeUnmount(() => window.removeEventListener('keydown', closeNonModalOnEscape))

const { tooltipThemeOverrides, tooltipOverlayStyle, tooltipContentStyle } = useTooltipTheme({
  maxWidth: '320px',
  whiteSpace: 'normal',
  overflowWrap: 'break-word',
})

// 流式内容滚动条引用
const feedbackDraft = ref('')
const activeCompareReasonKey = ref<string | null>(null)
const isActionDisabled = computed(() => props.isEvaluating || !!props.disableEvaluate)
const evaluationDisableMessage = computed(() =>
  isActionDisabled.value ? (props.disableEvaluateReason || '').trim() : '',
)
const currentEvaluationType = computed<EvaluationType>(
  () => props.currentType || props.result?.type || 'prompt-only',
)
const canShowRewriteAction = computed(() => !!props.canRewriteFromEvaluation && !!props.result)
const isRewriteDisabled = computed(() => !props.result || props.isEvaluating || !!props.stale)
const rewriteButtonLabel = computed(() => tOr('evaluation.compareSummary.rewriteButton'))
const rewriteButtonIsSoft = computed(() => props.rewriteRecommendation === 'skip')
const rewriteHintMessage = computed(() => {
  const reasons = collectUniqueCompareNotes(
    (props.rewriteReasons || []).map((reason) => localizeRewriteReason(t, reason)),
    2,
  )
  if (reasons.length) {
    return reasons.join(' ')
  }

  if (props.rewriteRecommendation === 'skip') {
    return tOr('evaluation.compareSummary.rewriteSkipHint')
  }

  if (props.rewriteRecommendation === 'minor-rewrite') {
    return tOr('evaluation.compareSummary.rewriteMinorHint')
  }

  return ''
})

const tOr = (key: string, fallback?: string): string => translateCompareLabel(t, key, undefined, fallback)

const normalizeInlineText = (value: string | undefined): string => (value || '').replace(/\s+/gu, ' ').trim()

const collectUniqueCompareNotes = (values: Array<string | undefined>, limit = 4): string[] => {
  const seen = new Set<string>()
  const results: string[] = []

  for (const value of values) {
    const normalized = normalizeInlineText(value)
    if (!normalized) continue

    const dedupeKey = normalized.toLocaleLowerCase()
    if (seen.has(dedupeKey)) continue

    seen.add(dedupeKey)
    results.push(normalized)

    if (results.length >= limit) {
      break
    }
  }

  return results
}

const compareMetadata = computed(() =>
  props.currentType === 'compare' ? getCompareEvaluationMetadata(props.result) : null,
)

const compareMode = computed(() => compareMetadata.value?.compareMode ?? null)

const compareStopSignals = computed(() => compareMetadata.value?.compareStopSignals)

const formatCompareMode = (mode: string | null): string => {
  if (!mode) return ''

  switch (mode) {
    case 'structured':
      return tOr('evaluation.compareShared.modeValues.structured')
    case 'generic':
      return tOr('evaluation.compareShared.modeValues.generic')
    default:
      return mode
  }
}

const formatCompareRole = (role: string): string => {
  switch (role) {
    case 'target':
      return tOr('evaluation.compareShared.roleValues.target')
    case 'baseline':
      return tOr('evaluation.compareShared.roleValues.baseline')
    case 'reference':
      return tOr('evaluation.compareShared.roleValues.reference')
    case 'referenceBaseline':
      return tOr('evaluation.compareShared.roleValues.referenceBaseline')
    case 'replica':
      return tOr('evaluation.compareShared.roleValues.replica')
    case 'auxiliary':
      return tOr('evaluation.compareShared.roleValues.auxiliary')
    default:
      return role
  }
}

const compareSnapshotRoleEntries = computed(() => {
  const rolePriority: Record<string, number> = {
    target: 0,
    baseline: 1,
    reference: 2,
    referenceBaseline: 3,
    replica: 4,
    auxiliary: 5,
  }

  return Object.entries(compareMetadata.value?.snapshotRoles || {})
    .sort(([leftSnapshotId, leftRole], [rightSnapshotId, rightRole]) => {
      const leftPriority = rolePriority[leftRole] ?? 999
      const rightPriority = rolePriority[rightRole] ?? 999

      if (leftPriority !== rightPriority) {
        return leftPriority - rightPriority
      }

      return leftSnapshotId.localeCompare(rightSnapshotId)
    })
    .map(([snapshotId, role]) => ({
      snapshotId,
      role,
      label: formatCompareRole(role),
    }))
})

const compareSnapshotDisplayEntries = computed(() =>
  [...compareSnapshotRoleEntries.value].sort((left, right) =>
    left.snapshotId.localeCompare(right.snapshotId),
  ),
)

const hasCompareReferenceContext = computed(() =>
  compareSnapshotRoleEntries.value.some(
    (entry) => entry.role === 'reference' || entry.role === 'referenceBaseline',
  ),
)

const shouldShowCompareModeChip = computed(() => compareMode.value === 'generic')

const formatStopSignalValue = (key: string, value: string): string => {
  const translationKey = `evaluation.compareMetadata.signalValues.${key}.${value}`

  switch (key) {
    case 'targetVsBaseline':
      return tOr(translationKey, value)
    case 'targetVsReferenceGap':
      return tOr(translationKey, value)
    case 'improvementHeadroom':
      return tOr(translationKey, value)
    case 'overfitRisk':
      return tOr(translationKey, value)
    case 'stopRecommendation':
      return tOr(`evaluation.compareShared.recommendationValues.${value}`, value)
    default:
      return value
  }
}

const getStopSignalLabel = (key: string): string => {
  switch (key) {
    case 'targetVsBaseline':
      return tOr('evaluation.compareMetadata.targetVsBaseline')
    case 'targetVsReferenceGap':
      return tOr('evaluation.compareMetadata.targetVsReferenceGap')
    case 'improvementHeadroom':
      return tOr('evaluation.compareMetadata.improvementHeadroom')
    case 'overfitRisk':
      return tOr('evaluation.compareMetadata.overfitRisk')
    case 'stopRecommendation':
      return tOr('evaluation.compareMetadata.stopRecommendation')
    default:
      return key
  }
}

const getCompactStopSignalLabel = (key: string): string => {
  switch (key) {
    case 'targetVsBaseline':
      return tOr('evaluation.compareSummary.compactSignals.targetVsBaseline')
    case 'targetVsReferenceGap':
      return tOr('evaluation.compareSummary.compactSignals.targetVsReferenceGap')
    case 'improvementHeadroom':
      return tOr('evaluation.compareSummary.compactSignals.improvementHeadroom')
    case 'overfitRisk':
      return tOr('evaluation.compareSummary.compactSignals.overfitRisk')
    default:
      return getStopSignalLabel(key)
  }
}

const getStopSignalType = (
  key: string,
  value: string,
): 'success' | 'warning' | 'error' | 'info' | 'default' => {
  if (key === 'targetVsBaseline') {
    if (value === 'improved') return 'success'
    if (value === 'regressed') return 'error'
    return 'warning'
  }
  if (key === 'targetVsReferenceGap') {
    if (value === 'none') return 'success'
    if (value === 'major') return 'warning'
    return 'info'
  }
  if (key === 'improvementHeadroom') {
    if (value === 'none' || value === 'low') return 'success'
    if (value === 'high') return 'warning'
    return 'info'
  }
  if (key === 'overfitRisk') {
    if (value === 'high') return 'error'
    if (value === 'medium') return 'warning'
    return 'success'
  }
  if (key === 'stopRecommendation') {
    if (value === 'stop') return 'warning'
    if (value === 'review') return 'error'
    return 'success'
  }
  return 'default'
}

const compareInsights = computed(() =>
  props.currentType === 'compare' ? getCompareInsights(props.result) : undefined,
)

const getCompareDecisionHeadline = (
  recommendation: 'continue' | 'stop' | 'review',
  targetVsBaseline: 'improved' | 'flat' | 'regressed' | undefined,
): string => {
  if (targetVsBaseline === 'regressed') {
    return tOr('evaluation.compareMetadata.decision.headlines.regressed')
  }

  if (recommendation === 'stop') {
    return tOr('evaluation.compareMetadata.decision.headlines.stop')
  }

  if (recommendation === 'review') {
    return tOr('evaluation.compareMetadata.decision.headlines.review')
  }

  return tOr('evaluation.compareMetadata.decision.headlines.continue')
}

const compareDecisionSummary = computed<CompareDecisionSummary | null>(() => {
  if (props.currentType !== 'compare') return null

  const stopSignals = compareStopSignals.value
  const insights = compareInsights.value
  if (!stopSignals && !insights) return null

  const targetVsBaseline = stopSignals?.targetVsBaseline
  const improvementHeadroom = stopSignals?.improvementHeadroom
  const overfitRisk = stopSignals?.overfitRisk

  const recommendation: 'continue' | 'stop' | 'review' =
    targetVsBaseline === 'regressed' || overfitRisk === 'high'
      ? 'review'
      : stopSignals?.stopRecommendation || 'continue'

  const recommendationType =
    recommendation === 'continue' ? 'success' : recommendation === 'stop' ? 'warning' : 'error'

  type CompareSignalChipKey =
    | 'targetVsBaseline'
    | 'targetVsReferenceGap'
    | 'overfitRisk'
    | 'improvementHeadroom'

  const preferredSignalKeys: CompareSignalChipKey[] = [
    'targetVsBaseline',
    'targetVsReferenceGap',
    'overfitRisk',
  ]

  const visibleSignalKeys: CompareSignalChipKey[] = preferredSignalKeys.filter((key) => {
    if (key === 'targetVsReferenceGap' && !hasCompareReferenceContext.value) {
      return false
    }

    return !!stopSignals?.[key]
  })
  if (!visibleSignalKeys.length && improvementHeadroom) {
    visibleSignalKeys.push('improvementHeadroom')
  }

  const signalChips = visibleSignalKeys.flatMap((key) => {
    const value = stopSignals?.[key]
    if (!value) return []

    return [
      {
        key,
        label: getCompactStopSignalLabel(key),
        value: formatStopSignalValue(key, value),
        type: getStopSignalType(key, value),
      },
    ]
  })

  return {
    recommendation,
    recommendationLabel: formatStopSignalValue('stopRecommendation', recommendation),
    recommendationType,
    headline: getCompareDecisionHeadline(recommendation, targetVsBaseline),
    signalChips,
  }
})

const displaySummaryText = computed(() => {
  const summary = props.result?.summary?.trim() || ''
  if (summary) {
    return summary
  }

  if (props.currentType === 'compare') {
    return compareDecisionSummary.value?.headline || ''
  }

  return ''
})

const compareSecondaryHeadline = computed(() => {
  if (props.currentType !== 'compare') return ''

  const headline = compareDecisionSummary.value?.headline?.trim() || ''
  if (!headline) return ''

  const summary = displaySummaryText.value
  if (!summary || summary === headline) {
    return ''
  }

  return headline
})

const compareReasonCards = computed<CompareReasonCard[]>(() => {
  if (props.currentType !== 'compare') return []

  const stopSignals = compareStopSignals.value
  const insights = compareInsights.value
  const cards: CompareReasonCard[] = []

  const targetVsBaseline = stopSignals?.targetVsBaseline
  if (insights?.progressSummary || targetVsBaseline) {
    const body =
      insights?.progressSummary?.analysis ||
      (() => {
        switch (targetVsBaseline) {
          case 'improved':
            return tOr('evaluation.compareSummary.reasonBodies.progress.improved')
          case 'flat':
            return tOr('evaluation.compareSummary.reasonBodies.progress.flat')
          case 'regressed':
            return tOr('evaluation.compareSummary.reasonBodies.progress.regressed')
          default:
            return ''
        }
      })()

    if (body) {
      cards.push({
        key: 'progress',
        title: tOr('evaluation.compareSummary.reasonTitles.progress'),
        body,
      })
    }
  }

  const targetVsReferenceGap = hasCompareReferenceContext.value
    ? stopSignals?.targetVsReferenceGap
    : undefined
  if (hasCompareReferenceContext.value && (insights?.referenceGapSummary || targetVsReferenceGap)) {
    const body =
      insights?.referenceGapSummary?.analysis ||
      (() => {
        switch (targetVsReferenceGap) {
          case 'none':
            return tOr('evaluation.compareSummary.reasonBodies.reference.none')
          case 'minor':
            return tOr('evaluation.compareSummary.reasonBodies.reference.minor')
          case 'major':
            return tOr('evaluation.compareSummary.reasonBodies.reference.major')
          default:
            return ''
        }
      })()

    if (body) {
      cards.push({
        key: 'reference',
        title: tOr('evaluation.compareSummary.reasonTitles.reference'),
        body,
      })
    }
  }

  const overfitRisk = stopSignals?.overfitRisk
  const improvementHeadroom = stopSignals?.improvementHeadroom
  if (insights?.stabilitySummary) {
    const body =
      insights?.stabilitySummary?.analysis ||
      (() => {
        if (overfitRisk === 'high') {
          return tOr('evaluation.compareSummary.reasonBodies.stability.high')
        }
        if (overfitRisk === 'medium') {
          return tOr('evaluation.compareSummary.reasonBodies.stability.medium')
        }
        if (improvementHeadroom === 'none' || improvementHeadroom === 'low') {
          return tOr('evaluation.compareSummary.reasonBodies.stability.low')
        }

        return tOr('evaluation.compareSummary.reasonBodies.stability.default')
      })()

    cards.push({
      key: 'stability',
      title: tOr('evaluation.compareSummary.reasonTitles.stability'),
      body,
    })
  }

  return cards
})

const activeCompareReasonCard = computed<CompareReasonCard | null>(() => {
  const cards = compareReasonCards.value
  if (!cards.length) return null

  return cards.find((card) => card.key === activeCompareReasonKey.value) || cards[0]
})

watch(
  () => [props.show, props.currentType, compareReasonCards.value.map((card) => card.key).join('|')] as const,
  ([visible, currentType]) => {
    if (!visible || currentType !== 'compare') {
      activeCompareReasonKey.value = null
      return
    }

    const cards = compareReasonCards.value
    if (!cards.length) {
      activeCompareReasonKey.value = null
      return
    }

    if (!activeCompareReasonKey.value || !cards.some((card) => card.key === activeCompareReasonKey.value)) {
      activeCompareReasonKey.value = cards[0].key
    }
  },
  { immediate: true },
)

const hasCompareMetadata = computed(() => !!compareMode.value || compareSnapshotRoleEntries.value.length > 0)

// 面板标题
const panelTitle = computed(() => {
  switch (props.currentType) {
    case 'result':
      return t('evaluation.title.result')
    case 'compare':
      return t('evaluation.title.compare')
    case 'prompt-only':
      return t('evaluation.title.promptOnly')
    case 'prompt-iterate':
      return t('evaluation.title.promptIterate')
    default:
      return t('evaluation.title.default')
  }
})

// 评分等级样式类
const actualScoreLevel = computed(() =>
  calculateScoreLevel(props.result?.score.overall) ?? props.scoreLevel,
)
const scoreLevelClass = computed(() => (actualScoreLevel.value ? `score-${actualScoreLevel.value}` : ''))
const scoreLevelText = computed(() => (actualScoreLevel.value ? t(scoreLevelLabel(actualScoreLevel.value)) : ''))

const getDimensionScoreClass = (score: number) => `score-${calculateScoreLevel(score)}`
const getDimensionStatus = (score: number) => scorePresentation(calculateScoreLevel(score)).progressStatus

// 处理显示更新
const handleUpdateShow = (value: boolean) => {
  emit('update:show', value)
}

// 关闭面板
const handleClose = () => {
  emit('update:show', false)
}

// 清除结果
const handleClear = () => {
  emit('clear')
}

// 重试评估
const handleRetry = () => {
  if (isActionDisabled.value) return
  emit('retry')
}

// 重新评估
const handleReEvaluateClick = () => {
  if (isActionDisabled.value) return

  const trimmed = feedbackDraft.value.trim()

  if (trimmed) {
    emit('evaluate-with-feedback', { feedback: trimmed })
    feedbackDraft.value = ''
    return
  }

  emit('re-evaluate')
}

// 应用改进建议到迭代
const handleApplyImprovement = (improvement: string) => {
  emit('apply-improvement', {
    improvement,
    type: currentEvaluationType.value,
  })
}

const handleRewriteFromEvaluation = () => {
  if (isRewriteDisabled.value || !props.result) return

  emit('rewrite-from-evaluation', {
    result: props.result,
    type: currentEvaluationType.value,
  })
}

// ===== patchPlan 相关逻辑 =====

// 获取操作类型样式
const getOperationType = (op: string): 'success' | 'warning' | 'error' | 'info' => {
  switch (op) {
    case 'insert':
      return 'success'
    case 'replace':
      return 'warning'
    case 'delete':
      return 'error'
    default:
      return 'info'
  }
}

const getOperationLabel = (op: string): string => {
  return tOr(`evaluation.diagnose.operation.${op}`, op)
}

const handleApplyPatchLocal = (operation: PatchOperation) => {
  if (isActionDisabled.value || !pendingPatches.value.some((item) => item.operation === operation)) return
  emit('apply-local-patch', { operation })
}

watch(
  () => props.show,
  (visible) => {
    if (!visible) {
      feedbackDraft.value = ''
    }
  },
)
</script>

<style scoped>
.submitted-prompt {
  width: 100%;
  box-sizing: border-box;
  max-height: 30vh;
  overflow: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  text-align: start;
  padding: 8px 12px;
  border-inline-start: 2px solid var(--ui-border);
  font: inherit;
  margin: 0;
}
.stream-preview .stream-source {
  height: 200px;
  flex: none;
}

.evaluation-results-body :deep(.evaluation-results) {
  max-height: calc(100vh - 120px);
}

.evaluation-actions {
  width: 100%;
}

.evaluation-sections {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.diagnostic-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.diagnostic-row + .diagnostic-row {
  border-top: 1px solid var(--ui-border);
  padding-top: 12px;
}
.previous-diagnosis-notice {
  padding: 0.8rem 1rem;
  border: 1px solid var(--ui-border);
  border-radius: 6px;
  background: var(--ui-surface-muted);
}
.evaluation-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px var(--ui-space-5);
  gap: var(--ui-space-4);
}

.previous-dimensions-loading {
  margin: 0;
  padding-inline-start: var(--ui-space-4);
  max-width: 100%;
  color: var(--ui-text-2);
  font-size: var(--ui-text-sm);
  overflow-wrap: anywhere;
}

.loading-text {
  font-size: var(--ui-text-base);
}

.stream-preview {
  width: 100%;
  margin-top: var(--ui-space-4);
  padding: var(--ui-space-3);
  background: var(--ui-surface-subtle);
  border-radius: var(--ui-radius-md);
}

.stream-label {
  display: block;
  margin-bottom: var(--ui-space-2);
  font-size: var(--ui-text-xs);
}

.stream-content {
  font-size: var(--ui-text-xs);
  white-space: pre-wrap;
  word-break: break-all;
}

.score-section {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-3);
  padding: var(--ui-space-4) var(--ui-space-5);
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius-lg);
  background: var(--ui-surface-subtle);
}

.overall-score {
  display: grid;
  gap: var(--ui-space-1);
}

.score-value {
  color: var(--ui-text-1);
  font-size: calc(var(--ui-text-xl) * 2);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}

.score-label {
  color: var(--ui-text-2);
  font-size: var(--ui-text-sm);
}

.score-level-text,
.dimension-score {
  padding: var(--ui-space-1) var(--ui-space-2);
  border-radius: var(--ui-radius-sm);
  background: var(--score-fill);
  color: var(--score-text);
  font-size: var(--ui-text-xs);
  font-weight: 600;
  line-height: 1.4;
}

.dimension-score {
  min-width: 3ch;
  text-align: center;
  font-family: var(--ui-font-mono);
  font-variant-numeric: tabular-nums;
}

.evaluation-results-body :deep(.evaluation-summary),
.evaluation-results-body :deep(.evaluation-advice) {
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius-lg);
  background: var(--ui-surface);
  box-shadow: none;
  overflow-wrap: anywhere;
}

.evaluation-results-body :deep(.evaluation-summary .n-card-content),
.evaluation-results-body :deep(.evaluation-advice .n-card-content) {
  padding: var(--ui-space-4);
  line-height: 1.65;
}

.compare-meta-block {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-2);
}

.compare-judgement-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--ui-border);
}

.compare-judgement-item:last-child {
  padding-bottom: 0;
  border-bottom: none;
}

.compare-section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-3);
}

.compare-section-header__main {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-2);
}

.compare-decision-subheadline {
  line-height: 1.5;
  font-size: var(--ui-text-sm);
}

.compare-decision-signals {
  flex-wrap: wrap;
}

.compare-context-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-2) var(--ui-space-3);
  padding: var(--ui-space-2) var(--ui-space-3);
  border-radius: var(--ui-radius-md);
  background: var(--ui-surface-subtle);
  border: 1px solid var(--ui-border);
}

.compare-role-inline-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px var(--ui-space-2);
}

.compare-role-inline-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: var(--ui-space-1) var(--ui-space-2);
  border-radius: var(--ui-radius-pill);
  background: var(--ui-surface-muted);
}

.compare-role-inline-item--target {
  background: var(--ui-success-soft);
}

.compare-role-inline-label {
  color: var(--ui-text-2);
  font-size: var(--ui-text-xs);
  line-height: 1.2;
}

.compare-focus-block {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-2);
}

.compare-focus-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: var(--ui-space-2);
}

.compare-focus-tab {
  max-width: 100%;
}

.compare-focus-tab__title {
  display: inline-flex;
  align-items: center;
}

.compare-focus-panel {
  padding: var(--ui-space-3);
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius-md);
  background: var(--ui-surface-subtle);
}

.compare-focus-panel__body {
  line-height: 1.6;
}

.compare-judgement-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--ui-space-2);
}

.compare-judgement-side {
  font-size: var(--ui-text-xs);
}

.compare-judgement-analysis {
  line-height: 1.5;
}

.compare-judgement-extra {
  font-size: var(--ui-text-xs);
  line-height: 1.5;
}

.dimension-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--ui-space-3);
  margin-bottom: var(--ui-space-2);
}

.analysis-text {
  white-space: pre-wrap;
  line-height: 1.6;
}

/* 改进建议项 */
.improvement-item {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--ui-space-3);
  width: 100%;
}

.improvement-text {
  flex: 1;
  word-break: break-word;
}

/* patchPlan 相关样式 */
.patch-item {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-2);
  width: 100%;
}

.patch-header {
  display: flex;
  align-items: center;
  gap: var(--ui-space-2);
}

.patch-instruction {
  flex: 1;
  word-break: break-word;
  font-size: var(--ui-text-sm);
}

.patch-diff-inline {
  background: var(--ui-surface-subtle);
  border-radius: var(--ui-radius-sm);
  padding: var(--ui-space-2) var(--ui-space-3);
  font-size: var(--ui-text-xs);
}

.patch-apply-btn {
  align-self: flex-end;
}

.feedback-section {
  margin: 0;
  border-color: var(--ui-border);
  border-radius: var(--ui-radius-md);
  background: var(--ui-surface-subtle);
}

.feedback-section :deep(.n-card-header) {
  padding: 10px var(--ui-space-3) 6px;
}

.feedback-section :deep(.n-card-content) {
  padding: 0 var(--ui-space-3) var(--ui-space-3);
}

.feedback-card-title {
  color: var(--ui-text-1);
  font-size: var(--ui-text-base);
  font-weight: 600;
}

.optional-tag {
  opacity: 0.85;
}

.score-section--previous {
  background: var(--ui-surface-subtle);
}
</style>
