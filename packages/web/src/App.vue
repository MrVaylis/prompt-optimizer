<template>
  <!--
        Web App 入口组件

        职责:
        - 作为 web 应用的入口点
        - 渲染 PromptOptimizerApp 主组件

        说明:
        - 所有核心逻辑已迁移至 @prompt-optimizer/ui 的 PromptOptimizerApp
        - 此文件仅作为应用壳，减少代码重复
    -->
  <div
    class="web-workspace"
    :class="{ 'parked-editor': secondary }"
    :inert="updateLocked || secondary || undefined"
    :aria-busy="updateLocked"
  >
    <PromptOptimizerApp v-if="!host || !host.primaryClosed.value" ref="workspace" />
  </div>
  <iframe
    v-for="editor in host?.frames ?? []"
    :key="editor.key"
    :ref="(el) => host?.bind(editor, el)"
    :src="editorUrl(editor.initialPath!)"
    class="session-editor"
    :class="{ 'parked-editor': active !== editor.key }"
    :inert="active !== editor.key || updateLocked || undefined"
    :aria-hidden="active !== editor.key"
    title="Рабочая область оптимизации"
    :data-active-workspace="active === editor.key ? 'true' : undefined"
  />
  <PwaControls v-if="!embedded" :prepare-for-update="prepareForUpdate" @update-lock="updateLocked = $event" />
</template>

<script setup lang="ts">
/**
 * Web App 入口组件
 *
 * @description
 * 轻量级入口组件，渲染 PromptOptimizerApp 主应用。
 * 所有业务逻辑、状态管理和事件处理均在 PromptOptimizerApp 中实现。
 */
import {
  PromptOptimizerApp,
  discardWorkspaceWrites,
  hostedWorkspace,
  i18n,
  refreshWorkspaceList,
  router,
  serverWorkspaces,
  usesServerWorkspaces,
  type WorkspaceController,
} from '@prompt-optimizer/ui'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { createWorkspaceHost } from './workspaceHost'
import PwaControls from './pwa/PwaControls.vue'
import type { WorkspaceUpdateHost, UpdatePreparation } from './pwa/update'

const embedded = hostedWorkspace()
const host = usesServerWorkspaces() && !embedded ? createWorkspaceHost() : undefined
const active = host?.active ?? ref('main')
const secondary = computed(() => !!host && active.value !== 'main')
const workspace = ref<
  | (WorkspaceUpdateHost & {
      sessionCheckpoint(): Promise<boolean>
      isReady: boolean
      refreshShared(): Promise<void>
    })
  | null
>(null)
const updateLocked = ref(false)
const nonce = host ? crypto.randomUUID() : ''
const editorUrl = (path: string) => location.pathname + '?poEditor=' + nonce + '#' + path
const controller: WorkspaceController = {
  checkpoint: () => workspace.value?.sessionCheckpoint() ?? Promise.resolve(false),
  prepareForUpdate: () => workspace.value?.prepareForUpdate() ?? Promise.resolve('save-failed'),
  discard: discardWorkspaceWrites,
  refreshShared: () => {
    void workspace.value?.refreshShared().catch(() => {})
  },
  applyLocale: (locale) => {
    i18n.global.locale.value = locale
  },
  async navigate(path) {
    if (router.currentRoute.value.fullPath !== path) await router.replace(path)
  },
  path: () => router.currentRoute.value.fullPath,
}
const view = embedded || (host && hostedWorkspace())
watch(
  [() => workspace.value?.isReady, serverWorkspaces.active],
  ([ready, id]) => {
    if (!ready || !id || !view) return
    if (host) host.primary.id = id
    view.register(controller)
  },
  { immediate: true },
)
watch(secondary, (parked) => {
  document.body.classList.toggle('po-parked-primary', parked)
  if (!parked) void refreshWorkspaceList().catch(() => {})
})
const removeRouteHook = view ? router.afterEach((to) => view.routed(to.fullPath)) : undefined
onBeforeUnmount(() => {
  removeRouteHook?.()
  host?.destroy()
  document.body.classList.remove('po-parked-primary')
})
const prepareForUpdate = async (): Promise<UpdatePreparation> =>
  host ? host.prepareForUpdate() : controller.prepareForUpdate()
</script>

<style scoped>
/* Preserve the shared UI's layout while providing an inert boundary during updates. */
.web-workspace {
  display: contents;
}
.session-editor {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  border: none;
  background: var(--ui-surface);
}
.parked-editor {
  display: none;
}
:global(body.po-parked-primary > :not(#app)) {
  visibility: hidden;
}
</style>
