import type { Template } from '../../types'
import { user_prompt_professional } from './user-prompt-professional'
import { user_prompt_professional_en } from './user-prompt-professional_en'

/** The first optimization uses exactly the canonical Professional messages.
 * Basic User orchestrates the bounded evaluation/patch loop locally. */
export const PROFESSIONAL_90_TEMPLATE_ID = 'user-prompt-professional-90'

export const user_prompt_professional_90: Template = {
  ...user_prompt_professional,
  id: PROFESSIONAL_90_TEMPLATE_ID,
  name: '专业优化（目标 90+ 分）',
  metadata: {
    ...user_prompt_professional.metadata,
    description: '先专业优化，再评估并精确修正；默认最多五次评估，可选上限八次。目标 90 分，不保证达到。',
  },
}

export const user_prompt_professional_90_en: Template = {
  ...user_prompt_professional_en,
  id: PROFESSIONAL_90_TEMPLATE_ID,
  name: 'Профессиональная 90+ бальная оптимизация',
  metadata: {
    ...user_prompt_professional_en.metadata,
    description:
      'Профессиональная оптимизация и точечные исправления с повторной оценкой. По умолчанию до 5 оценок, настраиваемый предел до 8. Цель — 90+, но достижение балла не гарантируется.',
  },
}
