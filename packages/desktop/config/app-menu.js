const { DEFAULT_UI_LOCALE, normalizeUiLocale } = require('./ui-locale')

const LABELS = {
  'ru-RU': {
    view: 'Вид',
    filemenu: 'Файл',
    editmenu: 'Правка',
    windowmenu: 'Окно',
    about: 'О программе',
    close: 'Закрыть',
    quit: 'Выйти',
    services: 'Службы',
    hide: 'Скрыть',
    hideothers: 'Скрыть остальные',
    unhide: 'Показать все',
    undo: 'Отменить',
    redo: 'Повторить',
    cut: 'Вырезать',
    copy: 'Копировать',
    paste: 'Вставить',
    pasteandmatchstyle: 'Вставить с текущим стилем',
    delete: 'Удалить',
    selectall: 'Выбрать всё',
    substitutions: 'Подстановки',
    showsubstitutions: 'Показать подстановки',
    togglesmartquotes: 'Типографские кавычки',
    togglesmartdashes: 'Типографские тире',
    toggletextreplacement: 'Замена текста',
    speech: 'Речь',
    startspeaking: 'Начать чтение',
    stopspeaking: 'Остановить чтение',
    reload: 'Перезагрузить',
    forcereload: 'Перезагрузить без кеша',
    toggledevtools: 'Инструменты разработчика',
    togglefullscreen: 'Полноэкранный режим',
    togglespellchecker: 'Проверка орфографии',
    minimize: 'Свернуть',
    zoom: 'Изменить размер окна',
    front: 'Все окна на передний план',
    reset: 'Исходный размер',
    zoomIn: 'Увеличить',
    zoomOut: 'Уменьшить',
  },
  'zh-CN': {
    view: '视图',
    filemenu: '文件',
    editmenu: '编辑',
    windowmenu: '窗口',
    about: '关于',
    close: '关闭',
    quit: '退出',
    services: '服务',
    hide: '隐藏',
    hideothers: '隐藏其他',
    unhide: '显示全部',
    undo: '撤销',
    redo: '重做',
    cut: '剪切',
    copy: '复制',
    paste: '粘贴',
    pasteandmatchstyle: '粘贴并匹配样式',
    delete: '删除',
    selectall: '全选',
    substitutions: '替换',
    showsubstitutions: '显示替换',
    togglesmartquotes: '智能引号',
    togglesmartdashes: '智能破折号',
    toggletextreplacement: '文本替换',
    speech: '朗读',
    startspeaking: '开始朗读',
    stopspeaking: '停止朗读',
    reload: '重新加载',
    forcereload: '强制重新加载',
    toggledevtools: '开发者工具',
    togglefullscreen: '切换全屏',
    togglespellchecker: '拼写检查',
    minimize: '最小化',
    zoom: '缩放窗口',
    front: '所有窗口置于前台',
    reset: '实际大小',
    zoomIn: '放大',
    zoomOut: '缩小',
  },
  'zh-TW': {
    view: '檢視',
    filemenu: '檔案',
    editmenu: '編輯',
    windowmenu: '視窗',
    about: '關於',
    close: '關閉',
    quit: '結束',
    services: '服務',
    hide: '隱藏',
    hideothers: '隱藏其他',
    unhide: '顯示全部',
    undo: '復原',
    redo: '重做',
    cut: '剪下',
    copy: '複製',
    paste: '貼上',
    pasteandmatchstyle: '貼上並比對樣式',
    delete: '刪除',
    selectall: '全選',
    substitutions: '替換',
    showsubstitutions: '顯示替換',
    togglesmartquotes: '智慧引號',
    togglesmartdashes: '智慧破折號',
    toggletextreplacement: '文字替換',
    speech: '朗讀',
    startspeaking: '開始朗讀',
    stopspeaking: '停止朗讀',
    reload: '重新載入',
    forcereload: '強制重新載入',
    toggledevtools: '開發者工具',
    togglefullscreen: '切換全螢幕',
    togglespellchecker: '拼字檢查',
    minimize: '最小化',
    zoom: '縮放視窗',
    front: '所有視窗置於前景',
    reset: '實際大小',
    zoomIn: '放大',
    zoomOut: '縮小',
  },
}

function labelsFor(locale) {
  return LABELS[normalizeUiLocale(locale) || DEFAULT_UI_LOCALE]
}

const PAGE_ZOOM_MENU_ITEMS = Object.freeze([
  { accelerator: 'CommandOrControl+0', action: 'reset' },
  { accelerator: 'CommandOrControl+Plus', action: 'zoomIn' },
  { accelerator: 'CommandOrControl+-', action: 'zoomOut' },
])

function buildPageZoomMenuItems({ onPageZoomAction = () => {}, locale = DEFAULT_UI_LOCALE } = {}) {
  const labels = labelsFor(locale)
  return PAGE_ZOOM_MENU_ITEMS.map(({ accelerator, action }) => ({
    label: labels[action],
    accelerator,
    click: (_menuItem, browserWindow) => onPageZoomAction(action, browserWindow?.webContents),
  }))
}

function buildAppMenuTemplate({
  isMac = process.platform === 'darwin',
  onPageZoomAction,
  locale = DEFAULT_UI_LOCALE,
} = {}) {
  const labels = labelsFor(locale)
  const roleItem = (role) => ({ role, label: labels[role.toLowerCase()] })
  return [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    roleItem('fileMenu'),
    roleItem('editMenu'),
    {
      label: isMac ? labels.view : '&' + labels.view,
      submenu: [
        roleItem('reload'),
        roleItem('forceReload'),
        roleItem('toggleDevTools'),
        { type: 'separator' },
        ...buildPageZoomMenuItems({ onPageZoomAction, locale }),
        { type: 'separator' },
        roleItem('togglefullscreen'),
      ],
    },
    roleItem('windowMenu'),
  ]
}

// The standard Electron menu roles expand into platform-specific submenus.
// Localizing their labels after expansion preserves native actions and shortcuts.
function localizeNativeMenu(menu, locale = DEFAULT_UI_LOCALE) {
  const labels = labelsFor(locale)
  for (const item of menu.items) {
    const role = item.role?.toLowerCase()
    const group = item.label === 'Substitutions' ? 'substitutions' : item.label === 'Speech' ? 'speech' : null
    if (role && labels[role]) item.label = labels[role]
    else if (group) item.label = labels[group]
    if (item.submenu) localizeNativeMenu(item.submenu, locale)
  }
  return menu
}

function getPageZoomShortcutAction(input) {
  if (!input || input.type !== 'keyDown') return null
  if (!(input.control || input.meta) || input.alt) return null

  const key = typeof input.key === 'string' ? input.key : ''
  const code = typeof input.code === 'string' ? input.code : ''

  if (key === '0' || code === 'Digit0' || code === 'Numpad0') {
    return 'reset'
  }

  if (key === '-' || key === '_' || code === 'Minus' || code === 'NumpadSubtract') {
    return 'zoomOut'
  }

  if (key === '+' || key === '=' || key === 'Plus' || code === 'Equal' || code === 'NumpadAdd') {
    return 'zoomIn'
  }

  return null
}

function shouldBlockPageZoomShortcut(input) {
  return getPageZoomShortcutAction(input) !== null
}

module.exports = {
  buildAppMenuTemplate,
  localizeNativeMenu,
  buildPageZoomMenuItems,
  getPageZoomShortcutAction,
  shouldBlockPageZoomShortcut,
}
