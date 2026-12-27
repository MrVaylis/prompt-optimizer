<template>
  <AdaptiveModal
    :show="show"
    :title="t('sessions.settings')"
    style="width: min(32rem, 96vw)"
    @update:show="$emit('update:show', $event)"
  >
    <section v-if="enabled" class="workspace-settings">
      <h3>{{ t('sessions.heading') }}</h3>
      <p>{{ t('sessions.retentionNote') }}</p>
      <label
        >{{ t('sessions.defaults') }}
        <NSelect
          :value="defaultTtl"
          :options="options"
          :disabled="busy"
          @update:value="(v) => change(() => setWorkspaceDefault(v))"
      /></label>
      <label v-if="current"
        >{{ t('sessions.current') }}
        <NSelect
          :value="current.ttl"
          :options="options"
          :disabled="busy"
          @update:value="(v) => change(() => updateWorkspace(active, { ttl: v }))"
      /></label>
      <p v-if="current?.ttl" class="expiry" data-testid="workspace-expiry">
        {{
          t('sessions.expires', {
            date: new Date(current.updated + current.ttl * 3_600_000).toLocaleString(locale),
          })
        }}
      </p>
      <NButton size="small" :disabled="busy" @click="recover">{{ t('sessions.importLegacy') }}</NButton>
    </section>
    <section class="site-settings">
      <div>
        <span>{{ t('workspace.theme') }}</span
        ><ThemeToggleUI />
      </div>
      <div>
        <span>{{ t('workspace.language') }}</span
        ><LanguageSwitchDropdown />
      </div>
      <AutoAnalyzeSetting />
    </section>
  </AdaptiveModal>
</template>
<script setup lang="ts">
import ThemeToggleUI from '../ThemeToggleUI.vue'
import LanguageSwitchDropdown from '../LanguageSwitchDropdown.vue'
import { computed, ref } from 'vue'
import { NSelect, NButton } from 'naive-ui'
import { useI18n } from 'vue-i18n'
import AdaptiveModal from '../common/AdaptiveModal.vue'
import AutoAnalyzeSetting from '../common/AutoAnalyzeSetting.vue'
import { useToast } from '../../composables/ui/useToast'
import {
  serverWorkspaces,
  setWorkspaceDefault,
  updateWorkspace,
  restoreLegacyWorkspace,
} from '../../stores/session/serverWorkspaces'
defineProps<{ show: boolean }>()
defineEmits<{ 'update:show': [boolean] }>()
const { active, rows, defaultTtl, enabled } = serverWorkspaces
const current = computed(() => rows.value.find((r) => r.id === active.value))
const { t, locale } = useI18n(),
  toast = useToast(),
  busy = ref(false)
const options = computed(() =>
  [0, 48, 168, 720].map((value, i) => ({
    value,
    label: t(['sessions.forever', 'sessions.h48', 'sessions.d7', 'sessions.d30'][i]!),
  })),
)
async function change(fn: () => Promise<unknown>) {
  if (busy.value) return
  busy.value = true
  try {
    await fn()
  } catch {
    toast.warning(t('sessions.failed'))
  } finally {
    busy.value = false
  }
}
function recover() {
  void change(async () => {
    const id = await restoreLegacyWorkspace()
    toast.info(t(id ? 'sessions.imported' : 'sessions.noLegacy'))
  })
}
</script>
<style scoped>
.site-settings {
  display: grid;
  gap: 12px;
  padding: 12px 8px;
}
.site-settings > div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.expiry {
  color: var(--ui-text-2);
  font-size: 0.875rem;
}
.workspace-settings {
  display: grid;
  gap: 12px;
  padding: 8px;
}
.workspace-settings h3,
.workspace-settings p {
  margin: 0;
}
.workspace-settings label {
  display: grid;
  gap: 4px;
}
.workspace-settings button {
  justify-self: start;
}
</style>
