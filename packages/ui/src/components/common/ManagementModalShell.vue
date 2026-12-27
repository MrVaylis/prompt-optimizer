<template>
  <AdaptiveModal
    v-bind="$attrs"
    :show="show"
    preset="card"
    :title="title"
    :size="size"
    :bordered="bordered"
    :segmented="segmented"
    :auto-focus="resolvedAutoFocus"
    :mask-closable="maskClosable"
    :compact-class="compactClass"
    :style="resolvedStyle"
    :content-style="resolvedContentStyle"
    @update:show="emit('update:show', $event)"
    @after-leave="emit('after-leave')"
  >
    <template #header-extra="slotProps">
      <slot name="header-extra" v-bind="slotProps || {}" />
      <span ref="closeLabelAnchor" hidden aria-hidden="true" />
    </template>
    <template v-for="name in forwardedSlots" #[name]="slotProps">
      <slot :name="name" v-bind="slotProps || {}" />
    </template>
  </AdaptiveModal>
</template>

<script setup lang="ts">
import { computed, ref, useSlots, watchPostEffect, type CSSProperties } from 'vue'
import { useI18n } from 'vue-i18n'
import type { CardProps } from 'naive-ui'
import AdaptiveModal from './AdaptiveModal.vue'
import { useWorkspaceLayout } from '../../composables/ui/useWorkspaceLayout'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    show?: boolean
    title?: string
    compactClass?: string
    width?: string
    maxWidth?: string
    desktopHeight?: string
    compactStyle?: CSSProperties
    compactContentStyle?: string | CSSProperties
    bodyPadding?: 'default' | 'none'
    scrollable?: 'internal' | 'body'
    size?: CardProps['size']
    bordered?: boolean
    segmented?: CardProps['segmented']
    autoFocus?: boolean
    maskClosable?: boolean
  }>(),
  {
    show: false,
    title: '',
    width: '90vw',
    maxWidth: '1200px',
    desktopHeight: 'min(82vh, 820px)',
    bodyPadding: 'default',
    scrollable: 'internal',
    size: 'large',
    bordered: false,
    segmented: true,
    maskClosable: true,
  },
)

const emit = defineEmits<{
  'update:show': [value: boolean]
  'after-leave': []
}>()

const { isCompact } = useWorkspaceLayout()
const { t } = useI18n()
const slots = useSlots()
const forwardedSlots = computed(() => Object.keys(slots).filter((name) => name !== 'header-extra'))
const closeLabelAnchor = ref<HTMLElement | null>(null)

// Naive UI's BaseClose hardcodes aria-label="close" and exposes no label prop.
// Localize the existing card control without replacing its keyboard behavior,
// layout, or modal close handler.
watchPostEffect(() => {
  const name = t('common.close')
  if (!props.show) return
  closeLabelAnchor.value
    ?.closest('.n-card-header')
    ?.querySelector(':scope > .n-card-header__close')
    ?.setAttribute('aria-label', name)
})

const resolvedAutoFocus = computed(() => (props.autoFocus !== undefined ? props.autoFocus : !isCompact.value))

const resolvedStyle = computed<CSSProperties>(() => {
  if (isCompact.value) {
    return props.compactStyle ?? { width: props.width, maxWidth: props.maxWidth }
  }
  return {
    width: props.width,
    maxWidth: props.maxWidth,
    height: props.desktopHeight,
    maxHeight: '90vh',
  }
})

const resolvedContentStyle = computed<string | CSSProperties | undefined>(() => {
  if (isCompact.value) {
    return props.compactContentStyle
  }
  return {
    ...(props.bodyPadding === 'none' ? { padding: '0' } : {}),
    display: 'flex',
    flexDirection: 'column',
    flex: '1 1 auto',
    minHeight: '0',
    overflow: props.scrollable === 'body' ? 'auto' : 'hidden',
  }
})
</script>
