<template>
  <NFormItem v-if="supported" :label="t('params.service_tier.label')">
    <NSpace align="center" :size="8">
      <NSwitch
        data-testid="text-model-fast-mode"
        :value="requested"
        :aria-label="t('params.service_tier.label')"
        @update:value="setRequested"
      />
      <NText depth="3">{{ t('params.service_tier.description') }}</NText>
    </NSpace>
  </NFormItem>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { NFormItem, NSpace, NSwitch, NText } from 'naive-ui'

const props = defineProps<{ provider: string; overrides: Record<string, unknown> }>()
const emit = defineEmits<{ 'update:overrides': [Record<string, unknown>] }>()
const { t } = useI18n()

const supported = computed(() => ['openai', 'openai-compatible'].includes(props.provider))
const requested = computed(() => props.overrides.service_tier === 'fast' || props.overrides.service_tier === 'priority')

// The advanced editor reads the same override. Never change effort or other model parameters.
function setRequested(enabled: boolean) {
  if (!supported.value || enabled === requested.value) return
  const overrides = { ...props.overrides }
  if (enabled) overrides.service_tier = 'fast'
  else delete overrides.service_tier
  emit('update:overrides', overrides)
}
</script>
