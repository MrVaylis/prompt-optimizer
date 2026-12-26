import { createAnalysisTemplate } from '../../builders';

export const template = createAnalysisTemplate(
  {
    id: 'evaluation-pro-variable-prompt-iterate',
    name: 'Оценка итерации промпта с переменными',
    description: 'Оценивает промпт с переменными с учётом требований к итерации.',
    language: 'en',
    tags: ['evaluation', 'prompt-iterate', 'pro', 'user', 'variable'],
  },
  {
    subjectLabel: 'variable prompt',
    roleName: 'Variable Prompt Iteration Analysis Expert',
  },
  true
);
