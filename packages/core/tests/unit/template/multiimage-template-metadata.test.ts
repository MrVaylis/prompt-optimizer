import { describe, expect, it } from 'vitest'

import { template as multiimageOptimizeEn } from '../../../src/services/template/default-templates/image-optimize/multiimage/multiimage-optimize_en'

describe('multiimage template metadata', () => {
  it('uses the standardized Russian builtin metadata', () => {
    expect(multiimageOptimizeEn.id).toBe('multiimage-optimize-en')
    expect(multiimageOptimizeEn.name).toBe('Настройка связей между референсами')
    expect(multiimageOptimizeEn.metadata.description).toBe(
      'Структурирует запрос по изображениям 1, 2 и 3 и их визуальным связям.',
    )
  })
})
