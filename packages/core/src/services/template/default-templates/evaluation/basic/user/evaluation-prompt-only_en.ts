import { createAnalysisTemplate } from '../../builders';

export const template = createAnalysisTemplate(
  {
    id: 'evaluation-basic-user-prompt-only',
    name: 'Прямая оценка пользовательского промпта',
    description: 'Напрямую оценивает качество пользовательского промпта.',
    language: 'en',
    tags: ['evaluation', 'prompt-only', 'basic', 'user'],
  },
  {
    subjectLabel: 'user prompt',
    roleName: 'User Prompt Analysis Expert',
  }
);
