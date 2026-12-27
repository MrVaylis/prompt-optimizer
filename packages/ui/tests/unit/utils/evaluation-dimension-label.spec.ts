import { describe, expect, it } from 'vitest'
import { evaluationDimensionLabel } from '../../../src/utils/evaluation-dimension-label'
import ru from '../../../src/i18n/locales/ru-RU/testing'

describe('localized built-in rubric labels', () => {
  const names = ru.evaluation.dimension as Record<string, string>
  const translate = (key: string) => names[key.replace('evaluation.dimension.', '')]!
  const has = (key: string) => Object.hasOwn(names, key.replace('evaluation.dimension.', ''))
  it('shows Russian labels for every weighted design key and leaves stored values intact', () => {
    const score = { key: 'goalClarity', label: 'Goal Clarity', score: 75 }
    expect(evaluationDimensionLabel(score, translate, has)).toBe('Ясность цели')
    expect(score).toEqual({ key: 'goalClarity', label: 'Goal Clarity', score: 75 })
    expect(
      ['instructionCompleteness', 'structuralExecutability', 'ambiguityControl', 'robustness'].map((key) =>
        evaluationDimensionLabel({ key, label: key }, translate, has),
      ),
    ).toEqual(['Полнота инструкций', 'Исполнимость структуры', 'Контроль неоднозначности', 'Устойчивость'])
  })
  it('keeps unknown model-specific dimension names', () => {
    expect(evaluationDimensionLabel({ key: 'customDimension', label: 'Мой критерий' }, translate, has)).toBe(
      'Мой критерий',
    )
  })
})
