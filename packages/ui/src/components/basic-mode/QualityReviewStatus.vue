<template>
  <div class="basic-quality-review" data-testid="basic-user-quality-review" role="status">
    <NText :depth="2">{{ message }}</NText>
    <NButton v-if="busy" size="small" secondary data-testid="basic-user-cancel-review" @click="$emit('cancel')">
      {{ t('qualityReview.cancel') }}
    </NButton>
  </div>
</template>
<script setup lang="ts">
import { NButton, NText } from 'naive-ui'
import { useI18n } from 'vue-i18n'
defineProps<{ busy: boolean; message: string }>()
defineEmits<{ cancel: [] }>()
const { t } = useI18n()
</script>
<style scoped>
.basic-quality-review {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
  gap: 6px; min-width: 0; padding: 6px 10px;
}
.basic-quality-review > :first-child { flex: 1 1 200px; min-width: 0; overflow-wrap: anywhere; }
</style>
