import { createAnalysisTemplate } from '../../builders';

export const template = createAnalysisTemplate(
  {
    id: 'evaluation-pro-variable-prompt-only',
    name: 'Прямая оценка промпта с переменными',
    description: 'Напрямую оценивает качество промпта с переменными.',
    language: 'en',
    tags: ['evaluation', 'prompt-only', 'pro', 'user', 'variable'],
  },
  {
    subjectLabel: 'variable prompt',
    roleName: 'Variable Prompt Analysis Expert',
  }
);
