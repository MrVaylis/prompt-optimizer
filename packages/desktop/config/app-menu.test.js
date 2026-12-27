const test = require('node:test')
const assert = require('node:assert/strict')

const {
  buildAppMenuTemplate,
  localizeNativeMenu,
  buildPageZoomMenuItems,
  getPageZoomShortcutAction,
  shouldBlockPageZoomShortcut,
} = require('./app-menu')

test('desktop app menu includes explicit page zoom items in the View menu', () => {
  const template = buildAppMenuTemplate({ isMac: false })
  const viewMenu = template.find((item) => item.label === '&Вид')

  assert.ok(viewMenu)
  assert.deepEqual(
    viewMenu.submenu.map((item) => item.role || item.type || item.label),
    [
      'reload',
      'forceReload',
      'toggleDevTools',
      'separator',
      'Исходный размер',
      'Увеличить',
      'Уменьшить',
      'separator',
      'togglefullscreen',
    ],
  )
})

test('desktop app menu keeps the macOS app menu while using explicit zoom items', () => {
  const template = buildAppMenuTemplate({ isMac: true })

  assert.equal(template[0]?.role, 'appMenu')
  assert.equal(
    template.some((item) => item.role === 'viewMenu'),
    false,
  )
})

test('desktop app menu does not include a Help menu', () => {
  const template = buildAppMenuTemplate({ isMac: false })
  assert.equal(
    template.some((item) => item.role === 'help'),
    false,
  )
})

test('desktop page zoom menu items expose the expected accelerators and actions', () => {
  const actions = []
  const mockWebContents = { id: 'focused-web-contents' }
  const items = buildPageZoomMenuItems({
    onPageZoomAction: (action, targetWebContents) => {
      actions.push([action, targetWebContents])
    },
  })

  assert.deepEqual(
    items.map((item) => [item.label, item.accelerator]),
    [
      ['Исходный размер', 'CommandOrControl+0'],
      ['Увеличить', 'CommandOrControl+Plus'],
      ['Уменьшить', 'CommandOrControl+-'],
    ],
  )

  for (const item of items) {
    item.click({}, { webContents: mockWebContents })
  }

  assert.deepEqual(actions, [
    ['reset', mockWebContents],
    ['zoomIn', mockWebContents],
    ['zoomOut', mockWebContents],
  ])
})

test('page zoom shortcut detection covers top-row, shifted, and numpad inputs', () => {
  assert.equal(
    getPageZoomShortcutAction({
      type: 'keyDown',
      control: true,
      meta: false,
      alt: false,
      key: '=',
      code: 'Equal',
    }),
    'zoomIn',
  )
  assert.equal(
    getPageZoomShortcutAction({
      type: 'keyDown',
      control: true,
      meta: false,
      alt: false,
      key: '+',
      code: 'Equal',
    }),
    'zoomIn',
  )
  assert.equal(
    getPageZoomShortcutAction({
      type: 'keyDown',
      control: true,
      meta: false,
      alt: false,
      key: '+',
      code: 'NumpadAdd',
    }),
    'zoomIn',
  )
  assert.equal(
    getPageZoomShortcutAction({
      type: 'keyDown',
      control: true,
      meta: false,
      alt: false,
      key: '-',
      code: 'Minus',
    }),
    'zoomOut',
  )
  assert.equal(
    getPageZoomShortcutAction({
      type: 'keyDown',
      control: true,
      meta: false,
      alt: false,
      key: '_',
      code: 'Minus',
    }),
    'zoomOut',
  )
  assert.equal(
    getPageZoomShortcutAction({
      type: 'keyDown',
      control: true,
      meta: false,
      alt: false,
      key: '0',
      code: 'Digit0',
    }),
    'reset',
  )
})

test('page zoom shortcut detection ignores unrelated shortcuts', () => {
  assert.equal(
    shouldBlockPageZoomShortcut({
      type: 'keyDown',
      control: true,
      meta: false,
      alt: false,
      key: 'i',
      code: 'KeyI',
    }),
    false,
  )
  assert.equal(
    shouldBlockPageZoomShortcut({
      type: 'keyDown',
      control: true,
      meta: false,
      alt: true,
      key: '=',
      code: 'Equal',
    }),
    false,
  )
  assert.equal(
    shouldBlockPageZoomShortcut({
      type: 'keyUp',
      control: true,
      meta: false,
      alt: false,
      key: '=',
      code: 'Equal',
    }),
    false,
  )
})

test('native submenus keep roles, accelerators and identity while their labels follow the selected language', () => {
  const closeItem = { role: 'close', label: 'Close', accelerator: 'CommandOrControl+W' }
  const speechItem = {
    label: 'Speech',
    submenu: {
      items: [
        { role: 'startSpeaking', label: 'Start Speaking' },
        { role: 'stopSpeaking', label: 'Stop Speaking' },
      ],
    },
  }
  const fileMenu = { role: 'fileMenu', label: 'File', submenu: { items: [closeItem] } }
  const menu = { items: [fileMenu, speechItem] }
  assert.equal(localizeNativeMenu(menu, 'en-US'), menu)
  assert.equal(fileMenu.label, 'Файл')
  assert.equal(closeItem.label, 'Закрыть')
  assert.equal(closeItem.role, 'close')
  assert.equal(closeItem.accelerator, 'CommandOrControl+W')
  assert.equal(speechItem.label, 'Речь')
  assert.equal(speechItem.submenu.items[0].label, 'Начать чтение')

  assert.equal(
    buildAppMenuTemplate({ locale: 'zh-CN', isMac: false }).find((i) => i.role === 'editMenu').label,
    '编辑',
  )
  assert.equal(
    buildAppMenuTemplate({ locale: 'zh-TW', isMac: false }).find((i) => i.role === 'windowMenu').label,
    '視窗',
  )
  assert.equal(localizeNativeMenu({ items: [closeItem] }, 'zh-TW').items[0].label, '關閉')
})
