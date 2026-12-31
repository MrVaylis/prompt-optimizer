<template>
  <nav
    v-if="enabled"
    class="session-wrap"
    :aria-label="t('sessions.heading')"
    data-testid="workspace-sessions"
  >
    <div v-for="row in rows" :key="row.id" class="session-pill" :class="{ active: row.id === active }">
      <button
        class="label"
        type="button"
        :aria-current="row.id === active ? 'page' : undefined"
        :title="name(row)"
        :disabled="busy"
        @click="select(row.id)"
      >
        {{ name(row) }}
      </button>
      <button
        type="button"
        class="icon rename"
        :aria-label="t('sessions.rename') + ': ' + name(row)"
        :disabled="busy"
        @click="rename(row)"
      >
        <Pencil :size="14" class="session-pencil" fill="#fff" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="icon danger"
        :aria-label="t('sessions.close') + ': ' + name(row)"
        :disabled="busy"
        @click="confirmClose(row)"
      >
        <X :size="15" />
      </button>
    </div>
    <button
      class="session-add"
      type="button"
      :disabled="busy"
      :aria-label="t('sessions.add')"
      :title="t('sessions.add')"
      @click="add"
    >
      <Plus :size="17" />
    </button>
    <span v-if="recovered" class="session-note" role="status">{{ t('sessions.recovered') }}</span>
    <NModal
      :show="!!editing"
      preset="dialog"
      :title="t('sessions.rename')"
      :positive-text="t('common.save')"
      :negative-text="t('common.cancel')"
      @positive-click="commitName"
      @negative-click="editing = null"
      @close="editing = null"
      @mask-click="editing = null"
    >
      <NInput
        v-model:value="newName"
        :maxlength="100"
        :aria-label="t('sessions.rename')"
        @keydown.enter.prevent="commitName"
      />
    </NModal>
    <NModal
      :show="!!closing"
      preset="dialog"
      type="warning"
      :positive-button-props="{ type: 'error' }"
      :theme-overrides="{ peers: { Dialog: { iconColorWarning: themeVars.errorColor } } }"
      :title="t('sessions.close')"
      :content="t('sessions.confirmClose', { name: closing ? name(closing) : '' })"
      :positive-text="t('sessions.close')"
      :negative-text="t('common.cancel')"
      @positive-click="remove"
      @negative-click="closing = null"
      @close="closing = null"
      @mask-click="closing = null"
    />
  </nav>
</template>
<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { hostedWorkspace } from '../../stores/session/workspaceHost'
import { NInput, NModal, useThemeVars } from 'naive-ui'
import { Pencil, Plus, X } from '@lucide/vue'
import { useI18n } from 'vue-i18n'
import { useToast } from '../../composables/ui/useToast'
import {
  serverWorkspaces,
  createWorkspace,
  updateWorkspace,
  closeWorkspace,
  refreshWorkspaceList,
  switchWorkspace,
  touchWorkspace,
  type WorkspaceRow,
} from '../../stores/session/serverWorkspaces'
const props = defineProps<{ checkpoint: () => Promise<boolean>; inFlight: () => boolean }>()
const { active, rows, enabled, recovered } = serverWorkspaces
const themeVars = useThemeVars()
const { t } = useI18n(),
  toast = useToast()
const busy = ref(false),
  editing = ref<WorkspaceRow | null>(null),
  closing = ref<WorkspaceRow | null>(null),
  newName = ref('')
const name = (row: WorkspaceRow) => row.name || t('sessions.number', { number: row.number })
async function run(fn: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  try {
    await fn()
  } catch {
    toast.warning(t('sessions.failed'))
    await refreshWorkspaceList().catch(() => {})
  } finally {
    busy.value = false
  }
}
async function ready() {
  const ok = await props.checkpoint()
  if (!ok) toast.warning(t('sessions.busy'))
  return ok
}
function select(id: string) {
  if (id !== active.value)
    void run(async () => {
      await switchWorkspace(id)
    })
}
function add() {
  void run(async () => {
    await switchWorkspace((await createWorkspace()).id)
  })
}
function rename(row: WorkspaceRow) {
  editing.value = row
  newName.value = name(row)
}
function commitName() {
  const row = editing.value,
    v = newName.value.trim()
  if (!row || !v) return false
  void run(async () => {
    await updateWorkspace(row.id, { name: v })
    editing.value = null
  })
  return false
}
function confirmClose(row: WorkspaceRow) {
  void run(async () => {
    if (!(await (hostedWorkspace()?.canClose(row.id) ?? (row.id !== active.value || ready())))) {
      toast.warning(t('sessions.busy'))
      return
    }
    await refreshWorkspaceList()
    closing.value = rows.value.find((r) => r.id === row.id) ?? null
  })
}
function remove() {
  const row = closing.value
  if (!row) return false
  void run(async () => {
    const view = hostedWorkspace()
    if (view && !(await view.canClose(row.id))) {
      closing.value = null
      toast.warning(t('sessions.busy'))
      return
    }
    closing.value = null
    const replacement = async () =>
      [...rows.value].reverse().find((other) => other.id !== row.id)?.id ?? (await createWorkspace()).id
    if (view) await view.close(row.id, replacement, () => closeWorkspace(row))
    else await closeWorkspace(row)
  })
  return false
}
let timer: ReturnType<typeof setInterval> | undefined
const refresh = () => {
  if (enabled.value && document.visibilityState === 'visible') void refreshWorkspaceList().catch(() => {})
}
onMounted(() => {
  if (!enabled.value) return
  window.addEventListener('focus', refresh)
  timer = setInterval(() => {
    if (props.inFlight()) void touchWorkspace().catch(() => {})
    refresh()
  }, 30_000)
})
onBeforeUnmount(() => {
  window.removeEventListener('focus', refresh)
  clearInterval(timer)
})
</script>
<style scoped>
.session-wrap {
  display: flex;
  /* Session numbering has a physical left-to-right order in every locale. */
  direction: ltr;
  flex-flow: row wrap;
  justify-content: flex-start;
  align-items: center;
  align-content: flex-start;
  gap: 6px;
  min-width: 0;
  min-height: min-content;
  max-width: 100%;
  box-sizing: border-box;
  padding: 0 4px 8px;
  /* MainLayout gives workspace children the remaining vertical space.
     This navigation instead occupies only its wrapped content height. */
  flex: 0 0 auto;
}
.session-pill,
.session-add {
  display: inline-flex;
  align-items: center;
  color: var(--ui-text-1);
  background: var(--ui-surface);
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius-pill);
  max-width: 100%;
  min-width: 0;
}
.session-pill.active {
  background: var(--ui-primary);
  border-color: var(--ui-primary-border);
  color: var(--ui-primary-fg);
}
.session-pill.active .label {
  font-weight: 600;
}
.session-pill button,
.session-add {
  cursor: pointer;
  min-height: 32px;
}
.session-pill button {
  color: inherit;
  background: transparent;
  border: 0;
  font: inherit;
  font-size: var(--ui-text-sm);
  line-height: 1.4;
}
.label {
  padding: 0 6px 0 12px;
  max-width: min(26ch, 55vw);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  direction: ltr;
}
.icon,
.session-add {
  display: inline-grid;
  place-items: center;
  min-width: 30px;
}
/* Keep the pencil's white fill independent of active, hover, keyboard focus
   and disabled states. Its neutral outline stays legible in light themes. */
.session-pill .rename {
  color: var(--ui-text-1);
}
.session-pill .danger {
  color: var(--ui-error, #d03050);
  margin-inline-end: 3px;
}
.session-wrap button:focus-visible {
  outline: 2px solid var(--ui-accent);
  outline-offset: 1px;
  border-radius: var(--ui-radius-pill);
}
.session-wrap button:disabled {
  opacity: 0.55;
  cursor: default;
}
.session-pill .rename:disabled {
  opacity: 1;
}
.session-note {
  flex-basis: 100%;
  font-size: 0.875rem;
}
@media (pointer: coarse) {
  .session-pill button,
  .session-add {
    min-height: 42px;
  }
  .icon,
  .session-add {
    min-width: 36px;
  }
}
</style>
