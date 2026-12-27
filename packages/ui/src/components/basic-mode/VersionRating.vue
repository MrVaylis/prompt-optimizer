<template>
  <div class="version-rating" data-testid="history-version-rating">
    <strong
      >{{ item ? 'Overall: ' + item.result.score.overall + '/100' : t('qualityReview.unrated') }}</strong
    >
    <span v-if="best"> · {{ t('qualityReview.best') }}</span>
    <template v-if="item">
      <small>{{ item.modelKey }} · {{ new Date(item.evaluatedAt).toLocaleString(locale) }}</small>
      <small>{{ item.result.score.dimensions.map(d => d.label + ': ' + d.score).join(' · ') }}</small>
      <small v-if="item.result.metadata?.modelOverall != null"
        >{{ t('qualityReview.modelScore') }}: {{ item.result.metadata.modelOverall }}</small
      >
    </template>
  </div>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { PromptRecord } from '@prompt-optimizer/core'
import { latestAssessment } from '../../utils/version-assessment'
const props = defineProps<{ record: PromptRecord; best?: boolean }>()
const { t, locale } = useI18n()
const item = computed(() => latestAssessment(props.record))
</script>
<style scoped>
.version-rating {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3em 0.7em;
  align-items: baseline;
}
.version-rating small {
  overflow-wrap: anywhere;
}
</style>
