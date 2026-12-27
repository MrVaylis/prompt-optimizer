<template>
  <WorkspaceSettings :show="settings" @update:show="$emit('update:settings', $event)" />
  <AdaptiveModal
    :show="logs"
    :title="t('sessions.logs')"
    style="width: min(48rem, 96vw)"
    @update:show="$emit('update:logs', $event)"
  >
    <ApiActivityJournal v-if="journal?.getRuns().length" :journal="journal" />
    <p v-else>{{ t('sessions.emptyLogs') }}</p>
  </AdaptiveModal>
</template>
<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { ApiActivityJournal as ActivityJournal } from '../../services/api-activity'
import ApiActivityJournal from '../common/ApiActivityJournal.vue'
import AdaptiveModal from '../common/AdaptiveModal.vue'
import WorkspaceSettings from './WorkspaceSettings.vue'
defineProps<{ settings: boolean; logs: boolean; journal?: ActivityJournal }>()
defineEmits<{ 'update:settings': [boolean]; 'update:logs': [boolean] }>()
const { t } = useI18n()
</script>
