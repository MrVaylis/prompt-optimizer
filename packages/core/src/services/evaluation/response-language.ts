import type { Message } from '../llm/types'

/** Response locale applies only to the evaluator's explanatory text. */
const russianResponseInstruction = [
  '## Язык ответа (ru-RU)',
  'Независимо от языка шаблона, исходного промпта и примеров пиши все пояснения оценки по-русски: summary, improvements, patchPlan[].instruction, analysis, evidence, learnableSignals, overfitWarnings, stopReasons и другие свободные текстовые поля, включая человекочитаемые названия измерений.',
  'Сохраняй исходную схему JSON, ключи, идентификаторы, числовые оценки, перечисления и технические обозначения. Цитаты из источника и patchPlan[].oldText воспроизводи дословно. В patchPlan[].newText сохраняй требуемый язык редактируемого промпта и его форматирование; не переводи промпт только из-за языка оценки.',
].join('\n')

export function localizeEvaluationResponse(messages: Message[], locale?: string): Message[] {
  if (locale?.toLowerCase() !== 'ru-ru') return messages
  const systemIndex = messages.findIndex((message) => message.role === 'system')
  if (systemIndex === -1) return [{ role: 'system', content: russianResponseInstruction }, ...messages]
  return messages.map((message, index) =>
    index === systemIndex
      ? { ...message, content: `${message.content}\n\n${russianResponseInstruction}` }
      : message,
  )
}
