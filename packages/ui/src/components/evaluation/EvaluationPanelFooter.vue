<template>
  <div class="evaluation-footer-container" data-testid="evaluation-panel-footer">
    <div
      class="evaluation-footer-actions"
      :class="{ 'has-clear': clearable, 'has-rewrite': showRewrite, 'rewrite-soft': rewriteSoft, 'has-evaluate': canEvaluate }"
    >
      <div v-if="clearable" class="evaluation-footer-action evaluation-footer-clear">
        <NButton quaternary @click="$emit('clear')">{{ t('common.clear') }}</NButton>
      </div>
      <div v-if="showRewrite" class="evaluation-footer-action evaluation-footer-rewrite">
        <NTooltip
          trigger="hover"
          :disabled="!rewriteHint"
          :theme-overrides="tooltipThemeOverrides"
          :overlay-style="tooltipOverlayStyle"
          :content-style="tooltipContentStyle"
        >
          <template #trigger>
            <span class="evaluation-footer-trigger">
              <NButton
                :type="rewriteSoft ? 'default' : 'primary'"
                :quaternary="rewriteSoft"
                :disabled="rewriteDisabled"
                data-testid="evaluation-panel-rewrite-from-evaluation"
                @click="$emit('rewrite')"
                >{{ rewriteLabel }}</NButton
              >
            </span>
          </template>
          <span>{{ rewriteHint }}</span>
        </NTooltip>
      </div>
      <div v-if="canEvaluate" class="evaluation-footer-action evaluation-footer-evaluate">
        <NTooltip
          trigger="hover"
          :disabled="!evaluationDisableMessage"
          :theme-overrides="tooltipThemeOverrides"
          :overlay-style="tooltipOverlayStyle"
          :content-style="tooltipContentStyle"
        >
          <template #trigger>
            <span class="evaluation-footer-trigger">
              <NButton
                type="primary"
                :disabled="evaluateDisabled"
                :loading="evaluating"
                data-testid="evaluation-panel-re-evaluate"
                @click="$emit('evaluate')"
                >{{ t('evaluation.reEvaluate') }}</NButton
              >
            </span>
          </template>
          <span>{{ evaluationDisableMessage }}</span>
        </NTooltip>
      </div>
      <div class="evaluation-footer-action evaluation-footer-close">
        <NButton @click="$emit('close')">{{ t('common.close') }}</NButton>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { NButton, NTooltip } from 'naive-ui'
import { useI18n } from 'vue-i18n'
import { useTooltipTheme } from '../../composables/ui/useTooltipTheme'

defineProps<{
  clearable: boolean
  showRewrite: boolean
  rewriteSoft: boolean
  rewriteDisabled: boolean
  rewriteHint: string
  rewriteLabel: string
  canEvaluate: boolean
  evaluateDisabled: boolean
  evaluating: boolean
  evaluationDisableMessage: string
}>()
defineEmits<{ clear: []; rewrite: []; evaluate: []; close: [] }>()

const { t } = useI18n()
const { tooltipThemeOverrides, tooltipOverlayStyle, tooltipContentStyle } = useTooltipTheme({
  maxWidth: '320px',
  whiteSpace: 'normal',
  overflowWrap: 'break-word',
})
</script>

<style scoped>
.evaluation-footer-container {
  width: 100%;
  min-width: 0;
  container-type: inline-size;
}
.evaluation-footer-actions {
  display: flex;
  justify-content: flex-end;
  align-items: stretch;
  gap: var(--ui-space-2, 8px);
}
.evaluation-footer-action {
  min-width: 0;
}
.evaluation-footer-clear {
  margin-inline-end: auto;
}
.evaluation-footer-trigger {
  display: flex;
  width: 100%;
}
.evaluation-footer-action :deep(.n-button) {
  max-width: 100%;
  min-width: 0;
}
@container (max-width: 650px) {
  /* Keep the neutral actions in row one. Filled primary actions are row
     two, even at mobile widths; the labels can wrap inside their buttons. */
  .evaluation-footer-actions {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
  .evaluation-footer-clear {
    grid-row: 1;
    grid-column: 1 / 4;
    margin: 0;
  }
  .evaluation-footer-close {
    grid-row: 1;
    grid-column: 4 / 7;
  }
  .evaluation-footer-rewrite {
    grid-row: 2;
    grid-column: 1 / 4;
  }
  .evaluation-footer-evaluate {
    grid-row: 2;
    grid-column: 4 / 7;
  }
  .evaluation-footer-actions:not(.has-clear) .evaluation-footer-close,
  .evaluation-footer-actions:not(.has-rewrite) .evaluation-footer-evaluate,
  .evaluation-footer-actions:not(.has-evaluate) .evaluation-footer-rewrite {
    grid-column: 1 / -1;
  }
  .has-rewrite.rewrite-soft .evaluation-footer-rewrite {
    grid-row: 1;
    grid-column: 1 / 4;
  }
  .has-rewrite.rewrite-soft .evaluation-footer-close {
    grid-row: 1;
    grid-column: 4 / 7;
  }
  .has-rewrite.rewrite-soft .evaluation-footer-evaluate {
    grid-column: 1 / -1;
  }
  .has-clear.has-rewrite.rewrite-soft .evaluation-footer-clear {
    grid-column: 1 / 3;
  }
  .has-clear.has-rewrite.rewrite-soft .evaluation-footer-rewrite {
    grid-column: 3 / 5;
  }
  .has-clear.has-rewrite.rewrite-soft .evaluation-footer-close {
    grid-column: 5 / 7;
  }
  .evaluation-footer-action :deep(.n-button) {
    width: 100%;
    min-height: 34px;
    height: auto;
    padding: 5px 8px;
    white-space: normal;
  }
  .evaluation-footer-action :deep(.n-button__content) {
    min-width: 0;
    white-space: normal;
    overflow-wrap: anywhere;
    text-align: center;
    line-height: 1.25;
  }
}
</style>
