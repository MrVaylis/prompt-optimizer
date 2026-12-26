<template>
  <div class="quality-budget">
    <NText :depth="2">{{ t('qualityReview.budget') }}</NText>
    <NSelect v-model:value="budget" size="small" :options="options" :disabled="disabled"
             :aria-label="t('qualityReview.budget')" data-testid="basic-user-quality-budget" />
    <NText :depth="3">{{ t('qualityReview.budgetHint', { patches: budget - 1 }) }}</NText>
  </div>
</template>
<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { NSelect, NText } from 'naive-ui'
import { PROFESSIONAL_DEFAULT_EVALUATIONS, PROFESSIONAL_MAX_EVALUATIONS } from '../../composables/prompt/professionalQualityReview'
const budget = defineModel<number>({ required: true })
defineProps<{ disabled: boolean }>()
const { t } = useI18n()
const options = [3, PROFESSIONAL_DEFAULT_EVALUATIONS, PROFESSIONAL_MAX_EVALUATIONS].map(
  value => ({ value, label: String(value) }),
)
</script>
<style scoped>
.quality-budget { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; min-width: 0; }
.quality-budget > .n-select { width: 76px; }
</style>
