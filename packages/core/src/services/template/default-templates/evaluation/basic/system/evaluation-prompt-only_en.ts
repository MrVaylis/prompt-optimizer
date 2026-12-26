import { createAnalysisTemplate } from '../../builders';

export const template = createAnalysisTemplate(
  {
    id: 'evaluation-basic-system-prompt-only',
    name: 'Прямая оценка системного промпта',
    description: 'Напрямую оценивает качество системного промпта.',
    language: 'en',
    tags: ['evaluation', 'prompt-only', 'basic', 'system'],
  },
  {
    subjectLabel: 'system prompt',
    roleName: 'System Prompt Analysis Expert',
  }
);
