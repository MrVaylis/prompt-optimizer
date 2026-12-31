<template>
  <EvaluationPanel
    non-modal
    :show="!!target"
    :is-evaluating="state.loading"
    :result="state.result"
    :submitted-prompt="target?.source"
    :stream-content="state.stream"
    :output-record="state.output"
    :error="state.error"
    current-type="prompt-only"
    :score-level="calculateScoreLevel(state.result?.score.overall ?? null)"
    :stale="state.stale"
    :stale-message="t('evaluation.stale.promptOnly')"
    readonly-target
    :can-apply-patch="state.canApplyPatch"
    @apply-local-patch="target && review.draftOpen.value && review.applyDraftPatch(target, $event.operation)"
    @update:show="!$event && review.close()"
    @re-evaluate="analyze()"
    @retry="analyze()"
    @evaluate-with-feedback="analyze($event.feedback)"
    @clear="target && review.clear(target)"
  />
</template>
<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { EvaluationPanel } from '../evaluation'
import { calculateScoreLevel } from '../evaluation/scorePresentation'
import { providePatchVisibility } from '../../composables/prompt/usePatchVisibility'
import type { useBasicOriginalReview } from '../../composables/prompt/useBasicOriginalReview'
const props = defineProps<{ review: ReturnType<typeof useBasicOriginalReview> }>()
const { t } = useI18n()
providePatchVisibility(() => false)
const target = props.review.opened
const state = computed(() => props.review.view(target.value ?? { chain: '', source: '' }, props.review.draftOpen.value))
const analyze = (focus?: string) => {
  if (target.value) props.review.start(target.value, { focus })
}
</script>
