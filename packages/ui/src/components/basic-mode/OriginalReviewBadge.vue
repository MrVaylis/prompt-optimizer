<template>
  <span :data-testid="testId">
    <EvaluationScoreBadge
      v-if="state.result || state.loading || state.error"
      type="prompt-only"
      size="small"
      readonly-target
      :can-apply-patch="state.canApplyPatch"
      @apply-patch="draft && review.applyDraftPatch(target, $event.operation)"
      detail-only
      :result="state.result"
      :score="state.result?.score.overall"
      :stale="state.stale"
      :stale-message="t('evaluation.stale.promptOnly')"
      :loading="state.loading"
      @show-detail="review.open(target, draft)"
      @evaluate="review.start(target)"
      @evaluate-with-feedback="review.start(target, { focus: $event.feedback })"
    />
    <FocusAnalyzeButton
      v-else
      type="prompt-only"
      :label="t('prompt.analyze')"
      :disabled="!target.source.trim()"
      :button-props="{ size: 'small', type: 'tertiary' }"
      @evaluate="analyze()"
      @evaluate-with-feedback="analyze($event.feedback)"
    >
      <template #icon><AnalyzeActionIcon /></template>
    </FocusAnalyzeButton>
  </span>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { EvaluationScoreBadge, FocusAnalyzeButton, AnalyzeActionIcon } from '../evaluation'
import { providePatchVisibility } from '../../composables/prompt/usePatchVisibility'
import type { useBasicOriginalReview, OriginalTarget } from '../../composables/prompt/useBasicOriginalReview'
const props = defineProps<{
  review: ReturnType<typeof useBasicOriginalReview>
  target: OriginalTarget
  draft?: boolean
  testId: string
}>()
const { t } = useI18n()
providePatchVisibility(() => false)
const state = computed(() => props.review.view(props.target, props.draft))
const analyze = (focus?: string) => {
  props.review.start(props.target, { focus })
  props.review.open(props.target, props.draft)
}
</script>
