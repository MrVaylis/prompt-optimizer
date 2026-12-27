<template>
  <section
    class="official-providers"
    aria-labelledby="official-provider-title"
    data-testid="official-provider-connections"
  >
    <h3 id="official-provider-title">{{ t('modelManager.officialProviders.title') }}</h3>
    <p class="intro">{{ t('modelManager.officialProviders.description') }}</p>
    <div class="provider-grid">
      <article v-for="entry in entries" :key="entry.providerId" class="provider-card">
        <h4>{{ t(`modelManager.officialProviders.${entry.providerId}.name`) }}</h4>
        <p>{{ t(`modelManager.officialProviders.${entry.providerId}.description`) }}</p>
        <div class="provider-actions">
          <span class="provider-status" :data-testid="`official-provider-status-${entry.providerId}`">
            {{ t(`modelManager.officialProviders.status.${entry.status}`) }}
          </span>
          <NButton
            size="small"
            secondary
            :disabled="disabled || !entry.available"
            :data-testid="`official-provider-open-${entry.providerId}`"
            @click="emit('open', entry.providerId, entry.modelId)"
          >
            {{ t(entry.modelId ? 'modelManager.officialProviders.configure' : 'modelManager.officialProviders.add') }}
          </NButton>
        </div>
        <template v-if="entry.providerId === 'openai'">
          <p class="subscription-note">{{ t(desktopSubscription
            ? 'modelManager.officialProviders.desktopPlan'
            : 'modelManager.officialProviders.webPlan') }}</p>
          <NButton
            v-if="desktopSubscription"
            text
            type="primary"
            :disabled="disabled"
            data-testid="official-provider-desktop-subscription"
            @click="emit('subscription')"
          >
            {{ t('chatgptSubscription.connect') }}
          </NButton>
        </template>
      </article>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { NButton } from 'naive-ui'
import { useI18n } from 'vue-i18n'
import type { TextModelConfig, TextProvider } from '@prompt-optimizer/core'

const providerIds = ['gemini', 'openai', 'anthropic'] as const
type ProviderId = (typeof providerIds)[number]
const props = defineProps<{
  models: readonly TextModelConfig[]
  providers: readonly TextProvider[]
  disabled: boolean
  desktopSubscription: boolean
}>()
const emit = defineEmits<{
  open: [providerId: ProviderId, modelId?: string]
  subscription: []
}>()
const { t } = useI18n()

function sameOfficialEndpoint(configured: string | undefined, official: string | undefined): boolean {
  if (!official) return false
  try {
    const expected = new URL(official)
    const actual = new URL(configured || official)
    const path = (url: URL) => url.pathname.replace(/\/+$/, '')
    return (
      expected.protocol === 'https:' &&
      actual.origin === expected.origin &&
      path(actual) === path(expected) &&
      !actual.username &&
      !actual.password &&
      !actual.search &&
      !actual.hash
    )
  } catch {
    return false
  }
}

function configuredModel(model: TextModelConfig): boolean {
  const modelId = model.modelId ?? model.modelMeta?.id
  const key = model.connectionConfig?.apiKey
  return (
    typeof modelId === 'string' &&
    modelId.trim() !== '' &&
    modelId !== 'unknown' &&
    typeof key === 'string' &&
    key.trim() !== ''
  )
}

// Report saved configuration, not successful authentication. Existing connections
// routed to a different endpoint should never be presented as an official API.
const entries = computed(() =>
  providerIds.map((providerId) => {
    const provider = props.providers.find((p) => p.id === providerId)
    const direct = props.models.filter(
      (model) =>
        (model.providerId ?? model.providerMeta?.id) === providerId &&
        (!model.providerMeta?.id || model.providerMeta.id === providerId) &&
        sameOfficialEndpoint(model.connectionConfig?.baseURL, provider?.defaultBaseURL),
    )
    const enabled = direct.find((model) => model.enabled && configuredModel(model))
    const saved = enabled ?? direct.find(configuredModel)
    const model = saved ?? direct[0]
    return {
      providerId,
      available: !!provider?.defaultBaseURL,
      modelId: model?.id,
      status: !provider ? 'unavailable' : enabled ? 'configured' : saved ? 'disabled' : 'unconfigured',
    }
  }),
)
</script>

<style scoped>
.official-providers {
  margin-bottom: var(--ui-space-4);
  padding: var(--ui-space-3);
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius-md, 8px);
}
h3,
h4 {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 600;
}
.intro,
.provider-card p {
  margin: 6px 0;
  font-size: 0.8rem;
  line-height: 1.5;
  color: var(--ui-text-2);
}
.provider-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: var(--ui-space-3);
}
.provider-card {
  min-width: 0;
  padding: var(--ui-space-3);
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius-md, 8px);
}
.provider-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-top: 8px;
}
.provider-status {
  font-weight: 500;
  font-size: 0.75rem;
  overflow-wrap: anywhere;
}
.provider-card .subscription-note {
  margin-top: 8px;
}
</style>
