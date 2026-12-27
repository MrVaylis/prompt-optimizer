<template>
  <div class="basic-quality-review" data-testid="basic-user-quality-review" role="status">
    <NText :depth="2">{{ message }}</NText>
    <NButton
      v-if="busy"
      size="small"
      secondary
      data-testid="basic-user-cancel-review"
      @click="$emit('cancel')"
    >
      {{ t('qualityReview.cancel') }}
    </NButton>
    <ol v-if="progress?.steps?.length" class="quality-steps" data-testid="quality-score-timeline">
      <li v-for="row in progress.steps" :key="row.index">
        {{ row.index }}. {{ t('qualityReview.method.' + row.method) }} ·
        {{ new Date(row.time).toLocaleTimeString(locale) }} · {{ row.previous ?? '—' }} →
        <strong>{{ row.score == null ? t('qualityReview.step.' + row.status) : row.score + '/100' }}</strong>
        <span v-if="row.previous != null && row.score != null"
          >({{ row.score >= row.previous ? '+' : '' }}{{ row.score - row.previous }})</span
        >
        · {{ t('qualityReview.best') }}: {{ row.best ?? '—' }}
      </li>
    </ol>
  </div>
</template>
<script setup lang="ts">
import { NButton, NText } from 'naive-ui'
import { useI18n } from 'vue-i18n'
import type { QualityReviewProgress } from '../../composables/prompt/professionalQualityReview'
defineProps<{ busy: boolean; message: string; progress?: QualityReviewProgress | null }>()
defineEmits<{ cancel: [] }>()
const { t, locale } = useI18n()
</script>
<style scoped>
.quality-steps {
  width: 100%;
  margin: 0;
  padding: 0;
  max-height: 9em;
  overflow-y: auto;
  list-style: none;
}
.basic-quality-review {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
  padding: 6px 10px;
}
.basic-quality-review > :first-child {
  flex: 1 1 200px;
  min-width: 0;
  overflow-wrap: anywhere;
}
</style>
