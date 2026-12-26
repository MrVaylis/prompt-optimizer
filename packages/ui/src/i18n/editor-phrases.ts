const russian = {
  Find: 'Найти', Replace: 'Заменить', next: 'Далее', previous: 'Назад', all: 'Все',
  'match case': 'Учитывать регистр', regexp: 'Регулярное выражение', 'by word': 'Целые слова',
  replace: 'Заменить', 'replace all': 'Заменить все', close: 'Закрыть',
  'Go to line': 'Перейти к строке', go: 'Перейти', 'current match': 'Текущее совпадение',
  'on line': 'в строке', 'replaced $ matches': 'Заменено совпадений: $',
  'replaced match on line $': 'Совпадение в строке $ заменено',
  Completions: 'Автодополнение', 'Control character': 'Управляющий символ',
  Diagnostics: 'Диагностика', 'No diagnostics': 'Нет замечаний', 'Selection deleted': 'Выделение удалено',
  'folded code': 'Свёрнутый код', to: 'до', unfold: 'Развернуть',
}
type EditorPhraseMap = Record<keyof typeof russian, string>

const simplifiedChinese: EditorPhraseMap = {
  Find: '查找', Replace: '替换', next: '下一项', previous: '上一项', all: '全部',
  'match case': '区分大小写', regexp: '正则表达式', 'by word': '全词匹配',
  replace: '替换', 'replace all': '全部替换', close: '关闭',
  'Go to line': '跳转到行', go: '跳转', 'current match': '当前匹配',
  'on line': '位于行', 'replaced $ matches': '已替换 $ 个匹配项',
  'replaced match on line $': '已替换第 $ 行的匹配项',
  Completions: '自动补全', 'Control character': '控制字符',
  Diagnostics: '诊断', 'No diagnostics': '无诊断信息', 'Selection deleted': '已删除选区',
  'folded code': '折叠的代码', to: '至', unfold: '展开',
}

const traditionalChinese: EditorPhraseMap = {
  Find: '尋找', Replace: '取代', next: '下一項', previous: '上一項', all: '全部',
  'match case': '區分大小寫', regexp: '正規表示式', 'by word': '全詞相符',
  replace: '取代', 'replace all': '全部取代', close: '關閉',
  'Go to line': '跳轉至行', go: '跳轉', 'current match': '目前相符項目',
  'on line': '位於行', 'replaced $ matches': '已取代 $ 個相符項目',
  'replaced match on line $': '已取代第 $ 行的相符項目',
  Completions: '自動完成', 'Control character': '控制字元',
  Diagnostics: '診斷', 'No diagnostics': '沒有診斷資訊', 'Selection deleted': '已刪除選取範圍',
  'folded code': '摺疊的程式碼', to: '至', unfold: '展開',
}

export function editorPhrases(locale: string): EditorPhraseMap {
  return locale === 'zh-TW' ? traditionalChinese : locale === 'zh-CN' ? simplifiedChinese : russian
}
