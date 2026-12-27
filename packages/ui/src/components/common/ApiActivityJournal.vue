<template>
  <section v-if="runs.length" class="api-activity" data-testid="api-activity-journal">
    <details open>
      <summary>
        <strong>{{ t('apiActivity.title') }}</strong>
        <span
          aria-live="polite"
          >{{ activeCount ? t('apiActivity.active', { count: activeCount }) : t('apiActivity.recent', { count: runs.length }) }}</span
        >
      </summary>
      <div class="api-activity-body">
        <div class="api-activity-top">
          <span>{{ t('apiActivity.privacy') }}</span>
          <button
            type="button"
            :disabled="!runs.some(run => run.terminal)"
            @click="journal.clearCompleted()"
            >{{ t('apiActivity.clear') }}</button
          >
        </div>
        <ol class="api-activity-runs">
          <li
            v-for="run in runs"
            :key="run.id"
            :data-run-id="run.id"
            :data-terminal="run.terminal || 'active'"
          >
            <div class="api-activity-heading">
              <strong>{{ t('apiActivity.operations.' + run.operation) }}</strong>
              <code>{{ run.method }}</code>
              <span :class="['api-activity-badge', 'api-activity-badge--' + (run.terminal || 'active')]">
                {{ t('apiActivity.stages.' + (run.events.at(-1)?.phase || 'started')) }}
              </span>
              <time :datetime="new Date(run.startedAt).toISOString()">{{ formatTime(run.startedAt) }}</time>
            </div>
            <ol class="api-activity-steps">
              <li v-for="event in run.events" :key="event.phase">
                <span>+{{ event.elapsedMs }} {{ t('apiActivity.milliseconds') }}</span>
                {{ t('apiActivity.stages.' + event.phase) }}
              </li>
            </ol>
            <span v-if="run.serviceTier" data-testid="actual-service-tier"
              >{{ t('sessions.actualTier') }}:
              {{ run.serviceTier

              }}<template v-if="run.serviceTier==='fast'||run.serviceTier==='priority'">
                · Fast Mode</template
              ></span
            >
            <span v-else-if="run.terminal==='succeeded'">{{ t('sessions.unreportedTier') }}</span>
            <span
              v-if="run.providerDispatchCount > 1"
              >{{ t('apiActivity.dispatchCount', { count: run.providerDispatchCount }) }}</span
            >
            <span v-if="run.failure" class="api-activity-error"
              >{{ t('apiActivity.errors.' + run.failure.kind)

              }}<template v-if="run.failure.httpStatus"> · HTTP {{ run.failure.httpStatus }}</template></span
            >
          </li>
        </ol>
      </div>
    </details>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ApiActivityJournal } from '../../services/api-activity'

const props = defineProps<{ journal: ApiActivityJournal }>()
const { t, locale } = useI18n()
const runs = computed(() => props.journal.getRuns())
const activeCount = computed(() => runs.value.filter((run) => !run.terminal).length)
const formatTime = (timestamp: number) => new Date(timestamp).toLocaleTimeString(locale.value)
</script>

<style scoped>
.api-activity {
  flex: 0 0 auto;
  min-height: 0;
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius, 8px);
  background: var(--ui-surface);
  font-size: 12px;
  margin-bottom: 8px;
}
.api-activity summary {
  cursor: pointer;
  padding: 6px 12px;
}
.api-activity summary span {
  margin-inline-start: 10px;
  opacity: 0.8;
}
.api-activity-body {
  max-height: min(16rem, 29vh);
  overflow: auto;
  overscroll-behavior: contain;
  padding: 0 12px 8px;
}
.api-activity-top,
.api-activity-heading {
  display: flex;
  flex-wrap: wrap;
  gap: 5px 10px;
  align-items: center;
}
.api-activity-top {
  justify-content: space-between;
  opacity: 0.9;
}
.api-activity-top button {
  border: 1px solid var(--ui-border);
  border-radius: 4px;
  background: transparent;
  padding: 2px 6px;
  cursor: pointer;
}
.api-activity-top button:disabled {
  opacity: 0.4;
  cursor: default;
}
.api-activity-runs,
.api-activity-steps {
  list-style: none;
  margin: 0;
  padding: 0;
}
.api-activity-runs > li {
  border-top: 1px solid var(--ui-border);
  padding: 6px 0;
}
.api-activity-heading time {
  margin-inline-start: auto;
  opacity: 0.75;
}
.api-activity-steps {
  display: flex;
  gap: 2px 16px;
  flex-wrap: wrap;
}
.api-activity-steps span {
  opacity: 0.7;
  margin-inline-end: 4px;
}
.api-activity-badge {
  border: 1px solid currentColor;
  padding: 0 5px;
  border-radius: 4px;
}
.api-activity-badge--failed,
.api-activity-error {
  color: var(--ui-error, #d03050);
}
.api-activity-badge--succeeded {
  color: var(--ui-success, #18a058);
}
.api-activity-badge--cancelled,
.api-activity-badge--unconfirmed {
  opacity: 0.75;
}
</style>
