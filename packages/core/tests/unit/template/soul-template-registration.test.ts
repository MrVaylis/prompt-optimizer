import { describe, expect, it } from 'vitest'

import { ALL_TEMPLATES } from '../../../src/services/template/default-templates'
import { StaticLoader } from '../../../src/services/template/static-loader'
import { Template } from '../../../src/services/template/types'

const getTemplateVariants = (id: string) =>
  Object.values(ALL_TEMPLATES).filter((template) => template.id === id)

const getMessageContents = (template: Template): string[] =>
  Array.isArray(template.content) ? template.content.map((message) => message.content) : [template.content]

const expectContainsOneOf = (content: string, phrases: string[]) => {
  expect(phrases.some((phrase) => content.includes(phrase))).toBe(true)
}

describe('SOUL template registration', () => {
  it('registers the SOUL template ids in optimize and iterate collections', () => {
    const loader = new StaticLoader()
    const templates = loader.loadTemplates()

    expect(templates.byType.optimize.zh['soul-openclaw-compose']).toBeDefined()
    expect(templates.byType.optimize.en['soul-openclaw-compose']).toBeDefined()
    expect(templates.byType.optimize.zh['soul-hermes-compose']).toBeDefined()
    expect(templates.byType.optimize.en['soul-hermes-compose']).toBeDefined()
    expect(templates.byType.iterate.zh['soul-iterate']).toBeDefined()
    expect(templates.byType.iterate.en['soul-iterate']).toBeDefined()

    expect(templates.byType.optimize.zh['soul-openclaw-compose'].name).toBe('OpenClaw-SOUL 结构化模板')
    expect(templates.byType.optimize.zh['soul-hermes-compose'].name).toBe('Hermes-SOUL 结构化模板')
    expect(templates.byType.iterate.zh['soul-iterate'].name).toBe('SOUL 定向迭代模板')
  })

  it('keeps single-file SOUL output as the default contract for compose templates', () => {
    const openclawVariants = getTemplateVariants('soul-openclaw-compose')
    const hermesVariants = getTemplateVariants('soul-hermes-compose')

    for (const template of [...openclawVariants, ...hermesVariants]) {
      const contents = getMessageContents(template).join('\n')

      expectContainsOneOf(contents, ['默认只输出一个文件', 'Обычно достаточно SOUL.md'])
      expectContainsOneOf(contents, ['直接输出 SOUL.md', 'Для одного файла выдай только его тело'])
      expect(contents).toContain('----- FILE: SOUL.md -----')
      expect(contents).toContain('----- END FILE -----')
      expect(contents).toContain('USER.md')
      expectContainsOneOf(contents, [
        '先判断输入里的信息属于哪一类',
        'Различай сведения о личности помощника и о пользователе',
      ])
      expectContainsOneOf(contents, [
        '通用示例，不要逐字照抄',
        'Примеры разделения, не для буквального копирования',
      ])
      expectContainsOneOf(contents, ['不要把“输出规则”', 'Не вноси инструкции о выдаче'])
      expectContainsOneOf(contents, [
        '不要为了“完整”而补齐通用模块',
        '不要为了看起来标准而补齐空模块',
        'omit it instead of padding with generic filler',
        'пустые опускай',
      ])
      expectContainsOneOf(contents, [
        '不要默认生成专门的规则/界限小节',
        'оставляй лишь разделы, подкреплённые запросом',
      ])
      expectContainsOneOf(contents, ['不要默认补行为限制', 'без незапрошенных отказов и широких ограничений'])
      expectContainsOneOf(contents, ['不要写 # SOUL.md', 'без заголовка «# SOUL.md»'])
      expectContainsOneOf(contents, [
        '参考骨架示例（仅示意，不要逐字照抄，也不是硬性要求）',
        'Каркас для ориентира (не копировать целиком)',
      ])
      expectContainsOneOf(contents, ['# Core Identity', '# Default Behavior', 'Поведение по умолчанию'])
      expectContainsOneOf(contents, ['# Speaking Style', '# Task Behavior', 'Работа над задачами'])
      expectContainsOneOf(contents, ['# Example Lines', 'Example Lines', 'Примеры реплик'])
    }
  })

  it('treats targeted SOUL iteration as natural-language-first and optional file splitting', () => {
    const variants = getTemplateVariants('soul-iterate')

    for (const template of variants) {
      const contents = getMessageContents(template).join('\n')

      expect(Array.isArray(template.content)).toBe(true)
      expectContainsOneOf(contents, ['自然语言', 'на естественном языке'])
      expectContainsOneOf(contents, ['不依赖固定格式', 'Принимай свободную формулировку'])
      expectContainsOneOf(contents, ['要叫我', 'Зови меня Сяое'])
      expect(contents).toContain('----- FILE: SOUL.md -----')
      expect(contents).toContain('USER.md')
      expectContainsOneOf(contents, [
        '先判断修改要求里哪些属于人格侧改动',
        'Сначала отличи изменения персонажа',
      ])
      expectContainsOneOf(contents, ['通用示例，不要逐字照抄', 'Это не готовая заготовка'])
      expectContainsOneOf(contents, ['不要把“输出规则”', 'Не помещай правила вывода'])
      expectContainsOneOf(contents, ['只改动与用户要求直接相关的章节', 'Изменяй только затронутые места'])
      expectContainsOneOf(contents, [
        '不要默认补出专门的规则/界限小节',
        'Не заводи раздел правил по умолчанию',
      ])
      expectContainsOneOf(contents, ['不要把界限改写成宽泛的拒绝规则', 'вместо общих отказов'])
      expectContainsOneOf(contents, ['不要写 # SOUL.md', 'без заголовка с именем файла'])
      expectContainsOneOf(contents, ['可参考的轻结构示意', 'Ориентиры, если нужны новые разделы'])
      expectContainsOneOf(contents, [
        '不要把示意骨架原样贴回去',
        'предпочитай структуру исходника и точечную правку',
      ])
      expectContainsOneOf(contents, ['角色落地原则', 'Границы и убедительность образа'])
      expectContainsOneOf(contents, ['默认自称、默认称呼', 'устойчивые самоназвание, обращение'])
      expectContainsOneOf(contents, ['Task Behavior', '# Task Behavior'])
      expectContainsOneOf(contents, ['Example Lines', '# Example Lines'])
    }
  })
})
