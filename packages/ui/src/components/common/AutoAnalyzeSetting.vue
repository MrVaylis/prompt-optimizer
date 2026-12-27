<template>
  <div class="auto-analyze-setting">
    <div class="auto-analyze-row">
      <span>{{ t('autoAnalyze.title') }}</span>
      <NSwitch
        data-testid="auto-analyze-setting"
        :value="enabled"
        :disabled="busy || !services?.preferenceService"
        :loading="busy"
        :aria-label="t('autoAnalyze.title')"
        @update:value="update"
      />
    </div>
    <p class="auto-analyze-note">{{ t('autoAnalyze.description') }}</p>
    <p v-if="failed" class="auto-analyze-note" role="status"
      >{{ t('autoAnalyze.unavailable') }}
      <NButton text size="tiny" :disabled="busy" @click="retry">{{ t('common.retry') }}</NButton>
    </p>
  </div>
</template>

<script setup lang="ts">
import { inject, ref, watch, type Ref } from 'vue'
import { NButton, NSwitch } from 'naive-ui'
import { useI18n } from 'vue-i18n'
import { useToast } from '../../composables/ui/useToast'
import { useAutoAnalyzePreference } from '../../composables/prompt/useAutoAnalyzePreference'
import type { AppServices } from '../../types/services'

const services = inject<Ref<AppServices | null>>('services', ref(null))
const { t } = useI18n()
const toast = useToast()
const preference = useAutoAnalyzePreference(services)
const { enabled } = preference
const busy = ref(false)
const failed = ref(false)
const failedValue = ref<boolean | null>(null)
const load = async () => {
  if (busy.value || !services.value?.preferenceService) return
  busy.value = true
  try {
    await preference.initialize()
    failed.value = false
  } catch {
    failed.value = true
  } finally {
    busy.value = false
  }
}
const update = async (value: boolean) => {
  if (busy.value || !services.value?.preferenceService) return
  busy.value = true
  try {
    await preference.setEnabled(value)
    failedValue.value = null
    failed.value = false
  } catch {
    failed.value = true
    failedValue.value = value
    toast.warning(t('autoAnalyze.updateFailed'))
  } finally {
    busy.value = false
  }
}
const retry = () => {
  if (failedValue.value !== null) void update(failedValue.value)
  else void load()
}
watch(
  () => services.value?.preferenceService,
  () => {
    failedValue.value = null
    void load()
  },
  { immediate: true },
)
</script>

<style scoped>
.auto-analyze-setting {
  padding: var(--ui-space-2, 8px);
  min-width: 0;
  max-width: 22rem;
}
.auto-analyze-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.auto-analyze-note {
  margin: 4px 0 0;
  font-size: var(--ui-text-xs);
  color: var(--ui-text-2);
  white-space: normal;
}
</style>
