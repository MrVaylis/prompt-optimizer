import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref, type Component } from 'vue'
import {
  applyPatchOperationsToText,
  type EvaluationResponse,
  type PatchOperation,
} from '@prompt-optimizer/core'
import EvaluationPanel from '../../../src/components/evaluation/EvaluationPanel.vue'
import EvaluationHoverCard from '../../../src/components/evaluation/EvaluationHoverCard.vue'
import { providePatchVisibility } from '../../../src/composables/prompt/usePatchVisibility'
import { EditorHistory } from '../../../src/utils/editor-history'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key: string) => key, te: () => false }),
}))

const components = [
  'NDrawerContent',
  'NSpace',
  'NCard',
  'NText',
  'NIcon',
  'NProgress',
  'NResult',
  'NSpin',
  'NScrollbar',
  'NEmpty',
  'NAlert',
  'NList',
  'NListItem',
  'NTag',
  'NTooltip',
  'NDivider',
  'CompareHelpButton',
  'FeedbackEditor',
]
const stubs: Record<string, Component> = Object.fromEntries(
  components.map((name) => [
    name,
    {
      name,
      template: '<div><slot /><slot name="header" /><slot name="footer" /><slot name="trigger" /></div>',
    },
  ]),
)
stubs.NDrawer = {
  props: ['show'],
  template: '<div v-if="show"><slot /></div>',
}
stubs.NButton = {
  props: ['disabled'],
  emits: ['click'],
  template: '<button :disabled="disabled" @click="$emit(\'click\', $event)"><slot /></button>',
}

const patch = (
  oldText: string,
  newText: string,
  instruction: string,
  occurrence?: number,
): PatchOperation => ({
  op: 'replace',
  oldText,
  newText,
  instruction,
  occurrence,
})

function mountWorkspace() {
  const first = patch('слово', 'первое', 'Первое совпадение', 1)
  const second = patch('слово', 'второе', 'Второе совпадение', 2)
  const missing = patch('нет', 'новое', 'Не найдено')
  const history = new EditorHistory('слово | слово')
  const result = ref<EvaluationResponse>({
    type: 'prompt-only',
    score: { overall: 73, dimensions: [] },
    summary: '',
    improvements: [],
    patchPlan: [first, second, missing],
  })
  const show = ref(true)
  const visible = ref(true)
  const apply = ({ operation }: { operation: PatchOperation }) => {
    const before = history.text
    const replaced = applyPatchOperationsToText(before, operation)
    if (replaced.ok) history.record(before, replaced.text, { isolated: true, patchOperations: [operation] })
  }
  const Workspace = defineComponent({
    setup() {
      providePatchVisibility((operation) => history.isPatchApplied(operation))
      return () =>
        h('main', [
          h('section', { id: 'drawer' }, [
            h(EvaluationPanel, {
              show: show.value,
              isEvaluating: false,
              currentType: 'prompt-only',
              result: result.value,
              streamContent: '',
              error: null,
              scoreLevel: 'good',
              onApplyLocalPatch: apply,
            }),
          ]),
          h(
            'section',
            { id: 'hover' },
            visible.value
              ? [h(EvaluationHoverCard, { result: result.value, type: 'prompt-only', onApplyPatch: apply })]
              : [],
          ),
        ])
    },
  })
  const wrapper = mount(Workspace, { global: { stubs } })
  const list = (view: 'drawer' | 'hover') =>
    wrapper.get('#' + view).findAll('[data-testid="diagnostic-patch-item"]')
  const labels = (view: 'drawer' | 'hover') => list(view).map((row) => row.get('.patch-instruction').text())
  const click = async (view: 'drawer' | 'hover', instruction: string) => {
    const row = list(view).find((row) => row.get('.patch-instruction').text() === instruction)
    if (!row) throw Error('Expected pending diagnostic: ' + instruction)
    await row.get('button.patch-apply-btn').trigger('click')
  }
  return { wrapper, history, result, show, visible, first, second, missing, list, labels, click }
}

describe('diagnostic visibility in drawer and score popover', () => {
  it('only removes successful exact transactions, restores undo/redo across views and does not hide a new result', async () => {
    const workspace = mountWorkspace()
    const { wrapper, history, labels, click, show, visible, result } = workspace
    const all = ['Первое совпадение', 'Второе совпадение', 'Не найдено']
    try {
      expect(labels('drawer')).toEqual(all)
      expect(labels('hover')).toEqual(all)
      await click('drawer', 'Второе совпадение')
      expect(history.text).toBe('слово | второе')
      expect(labels('drawer')).toEqual([all[0], all[2]])
      expect(labels('hover')).toEqual([all[0], all[2]])
      await click('hover', 'Не найдено')
      expect(history.text).toBe('слово | второе')
      expect(labels('drawer')).toEqual([all[0], all[2]])

      show.value = false
      visible.value = false
      await nextTick()
      show.value = true
      visible.value = true
      await nextTick()
      expect(labels('drawer')).toEqual([all[0], all[2]])
      expect(labels('hover')).toEqual([all[0], all[2]])

      history.move('undo', history.text)
      await nextTick()
      expect(labels('drawer')).toEqual(all)
      expect(labels('hover')).toEqual(all)
      history.move('redo', history.text)
      await nextTick()
      expect(labels('drawer')).toEqual([all[0], all[2]])
      expect(labels('hover')).toEqual([all[0], all[2]])
      await click('hover', 'Первое совпадение')
      expect(history.text).toBe('первое | второе')
      expect(labels('drawer')).toEqual([all[2]])
      expect(labels('hover')).toEqual([all[2]])

      result.value = { ...result.value, patchPlan: [{ ...workspace.second }] }
      await nextTick()
      expect(labels('drawer')).toEqual([all[1]])
      expect(labels('hover')).toEqual([all[1]])
    } finally {
      wrapper.unmount()
    }
  })

  it('deduplicates legacy plan entries in both views and removes the entire group after one apply', async () => {
    const { wrapper, result, first, second, missing, labels, click, history } = mountWorkspace()
    try {
      result.value = {
        ...result.value,
        patchPlan: [
          first,
          { ...first },
          { ...first, occurrence: undefined },
          { ...first, instruction: 'dup' },
          { ...first },
          second,
          missing,
        ],
      }
      await nextTick()
      expect(labels('drawer')).toEqual([first.instruction, second.instruction, missing.instruction])
      expect(labels('hover')).toEqual([first.instruction, second.instruction, missing.instruction])
      await click('drawer', second.instruction)
      await click('hover', first.instruction)
      expect(history.text).toBe('первое | второе')
      expect(labels('drawer')).toEqual([missing.instruction])
      expect(labels('hover')).toEqual([missing.instruction])
    } finally {
      wrapper.unmount()
    }
  })

  it('removes the empty diagnosis section after its final successful patch', async () => {
    const { wrapper, result, labels, click, first, history } = mountWorkspace()
    try {
      result.value = { ...result.value, patchPlan: [first] }
      await nextTick()
      await click('drawer', first.instruction)
      expect(labels('drawer')).toEqual([])
      expect(labels('hover')).toEqual([])
      expect(wrapper.get('#drawer').text()).not.toContain('evaluation.diagnose.title')
      expect(wrapper.get('#hover').text()).not.toContain('evaluation.diagnose.title')
      history.move('undo', history.text)
      await nextTick()
      expect(labels('drawer')).toEqual([first.instruction])
      expect(labels('hover')).toEqual([first.instruction])
    } finally {
      wrapper.unmount()
    }
  })
})
