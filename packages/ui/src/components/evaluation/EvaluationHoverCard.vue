<template>
  <div class="evaluation-hover-card">
    <!-- 加载状态 -->
    <div v-if="loading" class="hover-card-loading">
      <NSpin size="small" />
      <NText depth="3" class="meta-text">{{ t('evaluation.loading') }}</NText>
    </div>

    <!-- 有评估结果 -->
    <template v-else-if="result">
      <div class="hover-card-scroll">
        <NAlert v-if="stale" type="info" :show-icon="false" :bordered="false" class="stale-alert">
          {{ staleMessage || t('evaluation.stale.default') }}
        </NAlert>
        <NAlert
          v-if="disableEvaluate && disableEvaluateReason"
          type="warning"
          :show-icon="false"
          :bordered="false"
          class="stale-alert"
        >
          {{ disableEvaluateReason }}
        </NAlert>

        <!-- 总分 + 等级 -->
        <button
          type="button"
          class="score-header-button"
          :title="t('evaluation.viewDetails')"
          data-testid="evaluation-hover-score-summary"
          @click="handleShowDetail"
        >
          <NSpace align="center" :size="12" class="score-header">
            <NProgress
              type="circle"
              :percentage="result.score.overall"
              :status="getDimensionStatus(result.score.overall)"
              :color="getScorePresentation(result.score.overall).color"
              rail-color="var(--ui-surface-muted)"
              :stroke-width="8"
              :circle-gap="0"
              :show-indicator="true"
              :processing="false"
              class="overall-progress"
            >
              <span class="overall-value">{{ result.score.overall }}%</span>
            </NProgress>
            <div class="score-info">
              <NTag
                :type="getScorePresentation(result.score.overall).tone"
                :style="scoreStyle(calculateScoreLevel(result.score.overall))"
                class="score-tag"
                :bordered="false"
                size="small"
                round
              >
                {{ getScoreLevelText(result.score.overall) }}
              </NTag>
            </div>
          </NSpace>
        </button>

        <!-- 维度分数 -->
        <NCard embedded size="small" :bordered="false" class="section-card">
          <template #header>
            <NText depth="2" class="section-title">{{ t('evaluation.dimensions') }}</NText>
          </template>
          <NList :show-divider="false" class="compact-list">
            <NListItem v-for="dim in result.score.dimensions" :key="dim.key" class="compact-list-item">
              <div class="dimension-row" :style="scoreStyle(calculateScoreLevel(dim.score))">
                <NText depth="2" class="dimension-label">{{ evaluationDimensionLabel(dim, t, te) }}</NText>
                <NProgress
                  :percentage="dim.score"
                  :status="getDimensionStatus(dim.score)"
                  color="var(--score-color)"
                  rail-color="var(--ui-surface-muted)"
                  :show-indicator="false"
                  :height="6"
                  class="dimension-progress"
                />
                <NText class="dimension-score">{{ dim.score }}</NText>
              </div>
            </NListItem>
          </NList>
        </NCard>

        <!-- 精准修复（诊断分析） -->
        <NCard v-if="pendingPatches.length > 0" embedded size="small" :bordered="false" class="section-card">
          <template #header>
            <NSpace align="center" :size="6">
              <NIcon size="14" depth="3" aria-hidden="true">
                <Tool />
              </NIcon>
              <NText depth="2" class="section-title">{{ t('evaluation.diagnose.title') }}</NText>
            </NSpace>
          </template>
          <div class="diagnostic-list" role="list">
            <div
              v-for="{ operation: op, key } in pendingPatches"
              :key="key"
              class="compact-list-item"
              role="listitem"
              data-testid="diagnostic-patch-item"
            >
              <NSpace vertical :size="8" class="full-width">
                <NText
                  v-if="op.occurrence !== undefined"
                  depth="3"
                  >{{ t('evaluation.diagnose.occurrence', { occurrence: op.occurrence }) }}</NText
                >
                <NText class="patch-instruction">{{ op.instruction }}</NText>
                <div class="patch-diff-inline">
                  <InlineDiff :old-text="op.oldText" :new-text="op.newText" />
                </div>
                <NButton
                  size="tiny"
                  type="primary"
                  ghost
                  v-if="!readonlyTarget || canApplyPatch"
                  class="patch-apply-btn"
                  :disabled="canApplyPatch?.(op) === false"
                  :title="canApplyPatch?.(op) === false ? t('toast.warning.patchApplyFailed') : undefined"
                  @click.stop="handleApplyPatch(op)"
                >
                  {{ t('evaluation.diagnose.replaceNow') }}
                </NButton>
              </NSpace>
            </div>
          </div>
        </NCard>

        <!-- 改进建议 -->
        <NCard
          v-if="result.improvements && result.improvements.length > 0"
          embedded
          size="small"
          :bordered="false"
          class="section-card"
        >
          <template #header>
            <NSpace align="center" :size="6">
              <NIcon size="14" depth="3" aria-hidden="true">
                <Bulb />
              </NIcon>
              <NText depth="2" class="section-title">{{ t('evaluation.improvements') }}</NText>
            </NSpace>
          </template>
          <div class="improvement-list" role="list" data-testid="hover-improvements">
            <div v-for="(item, idx) in result.improvements" :key="idx" class="improvement-card" role="listitem">
                <NText depth="2" class="improvement-text">{{ item }}</NText>
                <NButton
                  size="tiny"
                  type="primary"
                  ghost
                  v-if="!readonlyTarget"
                  class="improvement-apply-btn"
                  @click.stop="handleApplyImprovement(item)"
                >
                  {{ t('evaluation.applyToIterate') }}
                </NButton>
            </div>
          </div>
        </NCard>

        <!-- 一句话总结 -->
        <NCard v-if="result.summary" embedded size="small" :bordered="false" class="section-card">
          <NText class="meta-text">{{ result.summary }}</NText>
        </NCard>

        <NDivider class="section-divider" />
        <NCard embedded size="small" :bordered="false" class="feedback-editor-card">
          <template #header>
            <NSpace align="center" :size="8">
              <NText depth="2" class="section-title">{{ t('evaluation.feedbackTitle') }}</NText>
              <NTag size="small" round :bordered="false" type="default" class="optional-tag">
                {{ t('evaluation.optional') }}
              </NTag>
            </NSpace>
          </template>
          <FeedbackEditor v-model="feedbackDraft" :show-actions="false" :disabled="disableEvaluate" />
        </NCard>

        <NDivider class="section-divider" />
        <NSpace justify="space-between" class="full-width">
          <NButton text size="tiny" data-testid="evaluation-hover-view-details" @click="handleShowDetail">
            {{ t('evaluation.viewDetails') }}
          </NButton>
          <NButton
            type="primary"
            size="tiny"
            :disabled="disableEvaluate"
            data-testid="evaluation-hover-re-evaluate"
            @click="handleEvaluateClick"
          >
            {{ t('evaluation.reEvaluate') }}
          </NButton>
        </NSpace>
      </div>
    </template>

    <!-- 无结果 -->
    <div v-else class="hover-card-empty">
      <NAlert
        v-if="disableEvaluate && disableEvaluateReason"
        type="warning"
        :show-icon="false"
        :bordered="false"
        class="stale-alert"
      >
        {{ disableEvaluateReason }}
      </NAlert>
      <NEmpty :description="t('evaluation.noResult')">
        <template #extra>
          <NSpace justify="center" :size="8">
            <NButton
              type="primary"
              size="small"
              :disabled="disableEvaluate"
              data-testid="evaluation-hover-evaluate"
              @click="handleEvaluateClick"
            >
              {{ t('evaluation.evaluate') }}
            </NButton>
          </NSpace>
        </template>
      </NEmpty>

      <NDivider class="section-divider" />
      <NCard embedded size="small" :bordered="false" class="feedback-editor-card">
        <template #header>
          <NSpace align="center" :size="8">
            <NText depth="2" class="section-title">{{ t('evaluation.feedbackTitle') }}</NText>
            <NTag size="small" round :bordered="false" type="default" class="optional-tag">
              {{ t('evaluation.optional') }}
            </NTag>
          </NSpace>
        </template>
        <FeedbackEditor v-model="feedbackDraft" :show-actions="false" :disabled="disableEvaluate" />
      </NCard>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { evaluationDimensionLabel } from '../../utils/evaluation-dimension-label'
import { calculateScoreLevel, scorePresentation, scoreStyle, scoreLevelLabel } from './scorePresentation'
import { usePendingDiagnosticPatches } from '../../composables/prompt/usePatchVisibility'
import {
  NAlert,
  NButton,
  NCard,
  NDivider,
  NEmpty,
  NIcon,
  NList,
  NListItem,
  NProgress,
  NSpace,
  NSpin,
  NTag,
  NText,
} from 'naive-ui'
import type { EvaluationResponse, EvaluationType, PatchOperation } from '@prompt-optimizer/core'
import { Lightbulb as Bulb, Wrench as Tool } from '@lucide/vue'
import InlineDiff from './InlineDiff.vue'
import FeedbackEditor from './FeedbackEditor.vue'

const props = defineProps<{
  result: EvaluationResponse | null
  type: EvaluationType
  loading?: boolean
  stale?: boolean
  staleMessage?: string
  readonlyTarget?: boolean
  canApplyPatch?: (operation: PatchOperation) => boolean
  disableEvaluate?: boolean
  disableEvaluateReason?: string
  /** 由父组件传入，用于在 popover 关闭时重置内部编辑器状态 */
  visible?: boolean
}>()

const emit = defineEmits<{
  (e: 'show-detail'): void
  (e: 'evaluate'): void
  (e: 'evaluate-with-feedback', payload: { feedback: string }): void
  (e: 'apply-improvement', payload: { improvement: string; type: EvaluationType }): void
  (e: 'apply-patch', payload: { operation: PatchOperation }): void
}>()

const { t, te } = useI18n()
const pendingPatches = usePendingDiagnosticPatches(() => props.result?.patchPlan)
const feedbackDraft = ref('')

watch(
  () => props.visible,
  (visible) => {
    if (visible === false) {
      feedbackDraft.value = ''
    }
  },
)

// 获取分数等级标签类型
const getScorePresentation = (score: number) => scorePresentation(calculateScoreLevel(score))

const getScoreLevelText = (score: number): string => {
  const level = calculateScoreLevel(score)
  return level ? t(scoreLevelLabel(level)) : ''
}

const getDimensionStatus = (score: number) => getScorePresentation(score).progressStatus

// 处理查看详情
const handleShowDetail = () => {
  emit('show-detail')
}

const handleEvaluateClick = () => {
  if (props.disableEvaluate) return

  const trimmed = feedbackDraft.value.trim()

  if (trimmed) {
    emit('evaluate-with-feedback', { feedback: trimmed })
    feedbackDraft.value = ''
    return
  }

  emit('evaluate')
  feedbackDraft.value = ''
}

// 处理应用改进建议到迭代
const handleApplyImprovement = (improvement: string) => {
  emit('apply-improvement', { improvement, type: props.type })
}

// 处理应用单个补丁
const handleApplyPatch = (operation: PatchOperation) => {
  if (!pendingPatches.value.some((item) => item.operation === operation)) return
  emit('apply-patch', { operation })
}
</script>

<style scoped>
.diagnostic-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.evaluation-hover-card {
  width: min(360px, calc(100vw - 32px));
  /* 避免在视口底部被截断：高度随视口缩放，内容内部滚动 */
  max-height: min(480px, calc(100vh - 32px));
  box-sizing: border-box;
  padding: 14px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.hover-card-scroll {
  flex: 1;
  min-height: 0;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-gutter: stable;
  padding-inline-end: 8px;
}

.meta-text {
  font-size: 12px;
}

.hover-card-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 16px 0;
}

.hover-card-empty {
  text-align: center;
  padding: 16px 0;
}

.full-width {
  width: 100%;
}

/* 分数头部 */
.score-header {
  margin-bottom: 10px;
}

.score-header-button {
  width: 100%;
  display: block;
  padding: 0;
  border: none;
  background: transparent;
  text-align: left;
  cursor: pointer;
  border-radius: 10px;
}

.score-header-button:hover {
  background: var(--ui-surface-hover);
}

.score-header-button:focus-visible {
  outline: 2px solid var(--ui-accent);
  outline-offset: 2px;
}

.stale-alert {
  margin-bottom: 10px;
}

.overall-progress {
  width: 56px;
  flex: 0 0 56px;
}

.overall-value {
  display: inline-block;
  max-width: 100%;
  font-size: 14px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  white-space: nowrap;
  text-align: center;
}

.score-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.section-card {
  margin-bottom: 10px;
}

.section-title {
  font-size: 12px;
  font-weight: 600;
}

.compact-list :deep(.n-list-item) {
  padding: 4px 0;
}

.compact-list-item {
  padding: 6px 0;
}

.dimension-row {
  display: grid;
  grid-template-columns: minmax(0, 45%) minmax(0, 1fr) minmax(30px, max-content);
  align-items: center;
  gap: 6px;
  min-width: 0;
  width: 100%;
  box-sizing: border-box;
}

.dimension-label {
  min-width: 0;
  font-size: 11px;
  overflow-wrap: anywhere;
}

.dimension-progress {
  min-width: 0;
  max-width: 100%;
}

.dimension-progress :deep(.n-progress-graph) {
  min-width: 0;
}

.score-tag,
.dimension-score {
  background: var(--score-fill);
  color: var(--score-text);
}

.dimension-score {
  display: inline-flex;
  justify-content: center;
  box-sizing: border-box;
  min-width: 30px;
  padding: 2px 4px;
  border-radius: var(--ui-radius-sm);
  white-space: nowrap;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.patch-instruction {
  font-size: 12px;
  font-weight: 500;
  word-break: break-word;
  color: var(--ui-text-1);
}

.patch-diff-inline {
  font-size: 11px;
}

.patch-apply-btn {
  align-self: flex-end;
}

.improvement-apply-btn {
  white-space: nowrap;
  align-self: flex-end;
}

.improvement-text {
  overflow-wrap: anywhere;
  min-width: 0;
}

.improvement-list {
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-3);
}

.improvement-card {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--ui-space-2);
  padding: var(--ui-space-3);
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius-sm);
}

.section-divider {
  margin: 8px 0;
}

.icon-action-btn {
  padding: 0;
}

.feedback-editor-card {
  margin: 0;
  text-align: left;
}

.feedback-editor-card :deep(.n-card-header) {
  padding: 8px 10px 6px;
}

.feedback-editor-card :deep(.n-card-content) {
  padding: 0 10px 10px;
}

.optional-tag {
  opacity: 0.85;
}
</style>
