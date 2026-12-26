import { createAnalysisTemplate } from '../../builders';

export const template = createAnalysisTemplate(
  {
    id: 'evaluation-pro-multi-prompt-only',
    name: 'Прямая оценка промпта диалога',
    description: 'Напрямую оценивает качество промпта диалога.',
    language: 'en',
    tags: ['evaluation', 'prompt-only', 'pro', 'system', 'multi'],
  },
  {
    subjectLabel: 'conversation prompt',
    roleName: 'Conversation Prompt Analysis Expert',
  }
);
