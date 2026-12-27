<template>
  <div class="parallel-launch">
    <NButton
      size="small"
      secondary
      data-testid="parallel-professional-open"
      @click="open"
      >{{ t('parallelProfessional.launch') }}</NButton
    >
  </div>
  <NModal
    v-model:show="visible"
    preset="card"
    :title="t('parallelProfessional.title')"
    :mask-closable="!busy"
    :closable="!busy"
    :close-on-esc="!busy"
    class="parallel-modal"
    style="width: min(96vw, 1500px)"
    data-testid="parallel-professional-panel"
  >
    <p>{{ t('parallelProfessional.notice') }}</p>
    <div class="parallel-actions">
      <div class="parallel-judge">
        <span>{{ t('parallelProfessional.judge') }}</span>
        <TextModelSelector
          parameters
          :options="options"
          clearable
          :clear-label="t('model.selector.followDefault')"
          :model-value="judge"
          :aria-label="t('parallelProfessional.judge')"
          data-testid="parallel-professional-judge"
          :disabled="busy || loading"
          @focus="emit('focus-model')"
          @config="emit('config')"
          @update:model-value="updateJudge"
        />
      </div>
      <NButton
        type="primary"
        data-testid="parallel-professional-run"
        :disabled="!canRun"
        @click="start"
        >{{ t('parallelProfessional.run') }}</NButton
      >
      <NButton
        v-if="busy && !saving"
        data-testid="parallel-professional-cancel"
        @click="active?.cancel()"
        >{{ t('parallelProfessional.stopAll') }}</NButton
      >
      <NButton
        v-if="best"
        secondary
        data-testid="parallel-professional-best"
        :disabled="busy || applyBlocked || stale || !best.recordId"
        @click="applyBest"
      >
        {{ t('parallelProfessional.apply') }}: {{ best.id }} ·
        <span class="parallel-score" :style="scoreStyle(calculateScoreLevel(weighted(best.result)))">
          {{ weighted(best.result) }}
        </span>
      </NButton>
    </div>
    <p v-if="!configured" role="status">{{ t('parallelProfessional.missing') }}</p>
    <p v-if="warning" role="alert">{{ t('parallelProfessional.noSave') }}</p>
    <p v-if="stale" role="status">{{ t('parallelProfessional.stale') }}</p>
    <p v-if="last" aria-live="polite"
      >{{ t('parallelProfessional.progress') }}: {{ processed }}/4 ·
      {{ t('parallelProfessional.judgeUsed') }}: {{ label(last.judge) }}
      <span v-if="saving">· {{ t('parallelProfessional.saving') }}</span></p
    >
    <div class="parallel-grid">
      <section
        v-for="(id, i) of COLUMNS"
        :key="id"
        class="parallel-column"
        :data-testid="'parallel-column-' + id"
      >
        <header class="parallel-column-header">
          <h3>
            {{ t('parallelProfessional.candidate') }} {{ id }}
            <small v-if="!busy && best?.id === id">{{ t('parallelProfessional.best') }}</small>
          </h3>
          <span
            v-if="last && weighted(last.rows[i].result) !== null"
            class="parallel-score"
            :style="scoreStyle(calculateScoreLevel(weighted(last.rows[i].result)))"
            :data-testid="'parallel-score-' + id"
            :title="t('parallelProfessional.score')"
          >{{ weighted(last.rows[i].result) }}</span>
          <NButton
            v-if="last && busy && running(last.rows[i])"
            size="tiny"
            class="parallel-column-cancel"
            :data-testid="'parallel-cancel-' + id"
            @click="active?.cancel(id)"
          >{{ t('parallelProfessional.stop') }}</NButton>
        </header>
        <TextModelSelector
          parameters
          :model-value="models[i]"
          :options="options"
          :aria-label="t('parallelProfessional.model') + ' ' + id"
          :disabled="busy || loading"
          :data-testid="'parallel-model-' + id"
          @focus="emit('focus-model')"
          @config="emit('config')"
          @update:model-value="setModel(i, $event)"
        />
        <p
          role="status"
          :data-testid="'parallel-status-' + id"
          >{{ last ? t('parallelProfessional.' + last.rows[i].stage) : t('parallelProfessional.waiting') }}</p
        >
        <template v-if="last">
          <small>{{ t('parallelProfessional.appliedModel') }}: {{ label(last.rows[i].model) }}</small>
          <pre v-if="last.rows[i].text" :data-testid="'parallel-text-' + id">{{ last.rows[i].text }}</pre>
          <div v-if="last.rows[i].result" class="parallel-details">
            <NButton
              size="small"
              secondary
              :aria-expanded="!!detailOpen[id]"
              :data-testid="'parallel-details-' + id"
              @click="detailOpen[id] = !detailOpen[id]"
            >{{ t('parallelProfessional.details') }}</NButton>
            <div v-if="detailOpen[id]" class="parallel-details-content">
              <p>{{ last.rows[i].result?.summary }}</p>
              <ul>
                <li v-for="d in last.rows[i].result?.score.dimensions" :key="d.key" class="parallel-dimension">
                  <span>{{ d.label }}</span>
                  <span class="parallel-score" :style="scoreStyle(calculateScoreLevel(d.score))">{{ d.score }}</span>
                </li>
              </ul>
              <ul>
                <li v-for="(suggestion, n) in last.rows[i].result?.improvements" :key="n">{{ suggestion }}</li>
              </ul>
            </div>
          </div>
        </template>
      </section>
    </div>
  </NModal>
</template>

<script setup lang="ts">
import { computed, inject, onBeforeUnmount, ref, shallowRef, triggerRef, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { NButton, NModal } from 'naive-ui'
import type { PromptRecord } from '@prompt-optimizer/core'
import type { AppServices } from '../../types/services'
import type { ModelSelectOption } from '../../types/select-options'
import TextModelSelector from '../TextModelSelector.vue'
import { calculateScoreLevel, scoreStyle } from '../evaluation/scorePresentation'
import { findTextModelSelection } from '../../utils/text-model-selection'
import {
  COLUMNS,
  PREF,
  archiveRun,
  bestRow,
  createRun,
  executeRun,
  parallelPorts,
  receipt,
  replayRun,
  weighted,
  type Candidate,
  type Run,
} from '../../composables/prompt/parallelProfessional'
const props = defineProps<{
  origin: string
  defaultModel: string
  defaultReviewer?: string
  options: ModelSelectOption[]
  applyBlocked: boolean
}>()
const emit = defineEmits<{ apply: [record: PromptRecord]; 'focus-model': []; config: [] }>()
const services = inject<Ref<AppServices | null>>('services', ref(null))
const { t, locale } = useI18n()
const visible = ref(false),
  loading = ref(false),
  busy = ref(false),
  saving = ref(false),
  warning = ref(false)
const models = ref<string[]>([]),
  judgeOverride = ref('')
const judge = computed(() => judgeOverride.value || props.defaultReviewer || props.defaultModel)
const last = shallowRef<Run>()
const detailOpen = ref<Record<string, boolean>>({})
let active: ReturnType<typeof executeRun> | undefined
let generation = 0,
  disposed = false
const running = (row: Candidate) => row.stage === 'optimizing' || row.stage === 'evaluating'
const processed = computed(() => last.value?.rows.filter((v) => !running(v)).length ?? 0)
const configured = computed(
  () => !!props.origin.trim() && !!judge.value && models.value.length === 4 && models.value.every(Boolean),
)
const canRun = computed(
  () =>
    configured.value &&
    !busy.value &&
    !loading.value &&
    !!services.value?.evaluationService &&
    !!services.value.historyManager.saveAssessment,
)
const stale = computed(() => !!last.value && last.value.origin !== props.origin)
const best = computed(() => bestRow(last.value?.rows || []))
const label = (key: string) => {
  const match = findTextModelSelection(props.options, key)
  return match ? match.primary + ' / ' + (match.raw?.modelMeta?.name || match.raw?.modelMeta?.id || '') : key
}
async function open() {
  visible.value = true
  if (busy.value || loading.value || !services.value) return
  const prefix = ++generation
  const origin = props.origin
  loading.value = true
  warning.value = false
  try {
    const { preferenceService, historyManager } = services.value
    const saved = await preferenceService.get<{ models: string[]; judge: string } | null>(
      PREF + ':models',
      null,
    )
    if (disposed || generation !== prefix) return
    models.value = COLUMNS.map(
      (_, i) => (typeof saved?.models?.[i] === 'string' && saved.models[i]) || props.defaultModel,
    )
    judgeOverride.value = typeof saved?.judge === 'string' ? saved.judge : ''
    const pointer = await preferenceService.get<ReturnType<typeof receipt> | null>(PREF + ':last', null)
    const previous = pointer && (await replayRun(pointer, historyManager, origin))
    if (!disposed && prefix === generation && origin === props.origin && previous) last.value = previous
  } catch {
    if (!disposed && prefix === generation) warning.value = true
  } finally {
    if (!disposed && prefix === generation) loading.value = false
  }
}
let configWrite = Promise.resolve()
function remember() {
  const target = services.value?.preferenceService
  if (!target) return
  const data = { models: [...models.value], judge: judgeOverride.value }
  configWrite = configWrite
    .then(() => target.set(PREF + ':models', data))
    .catch(() => {
      warning.value = true
    })
}
function updateJudge(key: string) {
  judgeOverride.value = key
  remember()
}
function setModel(i: number, key: string) {
  models.value[i] = key
  remember()
}

async function start() {
  if (!canRun.value || !services.value) return
  const svc = services.value,
    token = ++generation
  const run = createRun(props.origin, [...models.value], judge.value, locale.value)
  busy.value = true
  warning.value = false
  last.value = run
  detailOpen.value = {}
  const now = () => !disposed && token === generation
  try {
    remember()
    const worker = executeRun(run, parallelPorts(svc), () => {
      if (now()) triggerRef(last)
    })
    active = worker
    await worker.done
    // A canceled column can have a fully generated candidate, but never a pending/fake score.
    // Other columns' terminal results remain independently usable.
    saving.value = true
    if (!(await archiveRun(run, svc.historyManager))) warning.value = true
    if (now()) {
      await svc.preferenceService.set(PREF + ':last', receipt(run))
      window.dispatchEvent(new CustomEvent('prompt-optimizer:history-refresh'))
    }
  } catch {
    if (now()) warning.value = true
  } finally {
    if (now()) {
      busy.value = false
      saving.value = false
      active = undefined
      triggerRef(last)
    }
  }
}
async function applyBest() {
  const row = best.value,
    run = last.value
  if (!row?.recordId || !run || stale.value || busy.value || props.applyBlocked) return
  try {
    const record = await services.value?.historyManager.getRecord(row.recordId)
    if (disposed || last.value !== run || stale.value || busy.value || props.applyBlocked) return
    if (
      record?.originalPrompt !== run.origin ||
      record.optimizedPrompt !== row.text ||
      record.metadata?.parallelProfessional?.runId !== run.id ||
      record.metadata.assessments?.['prompt-only']?.runId !== run.id
    )
      throw new Error('Stale record')
    emit('apply', record)
    visible.value = false
  } catch {
    warning.value = true
  }
}
watch(
  () => props.origin,
  () => active?.cancel(),
  { flush: 'sync' },
)
onBeforeUnmount(() => {
  disposed = true
  generation++
  active?.cancel()
})
defineExpose({ isUpdateBusy: () => busy.value })
</script>
<style scoped>
.parallel-launch {
  display: flex;
  padding-inline: 0.5rem;
}
.parallel-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 0.75rem;
}
.parallel-judge {
  min-width: 13rem;
}
.parallel-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
  gap: 0.75rem;
  margin-top: 1rem;
}
.parallel-column {
  min-width: 0;
  overflow-wrap: anywhere;
  border: 1px solid var(--ui-border, #8885);
  border-radius: 0.6rem;
  padding: 0.75rem;
}
.parallel-column-header {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 40px minmax(0, 1fr);
  align-items: center;
  min-height: 28px;
  gap: var(--ui-space-2);
  margin-bottom: var(--ui-space-2);
}

.parallel-column-header h3 {
  grid-column: 1;
  margin: 0;
  min-width: 0;
  font-size: var(--ui-text-sm);
  line-height: 1.4;
}

.parallel-column-header h3 small {
  display: block;
  color: var(--ui-text-2);
  font-weight: 400;
}

.parallel-score {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  min-width: 40px;
  padding: 3px 6px;
  border-radius: var(--ui-radius-sm);
  box-sizing: border-box;
  background: var(--score-fill);
  color: var(--score-text);
  font-weight: 600;
  font-size: var(--ui-text-xs);
  font-variant-numeric: tabular-nums;
  line-height: 1.35;
  white-space: nowrap;
}

.parallel-column-header .parallel-score {
  grid-column: 2;
  justify-self: center;
}

.parallel-column-cancel {
  grid-column: 3;
  justify-self: end;
}

.parallel-details {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--ui-space-2);
  margin-top: var(--ui-space-2);
}

.parallel-details-content {
  align-self: stretch;
  min-width: 0;
}

.parallel-details-content ul {
  padding: 0;
  list-style: none;
}

.parallel-dimension {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--ui-space-2);
  padding-block: 3px;
}
.parallel-column pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font: inherit;
  max-height: 45vh;
  overflow-y: auto;
}
</style>
