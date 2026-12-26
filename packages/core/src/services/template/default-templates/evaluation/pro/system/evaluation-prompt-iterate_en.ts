import { createAnalysisTemplate } from '../../builders';

export const template = createAnalysisTemplate(
  {
    id: 'evaluation-pro-multi-prompt-iterate',
    name: 'Оценка итерации промпта диалога',
    description: 'Оценивает промпт диалога с учётом требований к итерации.',
    language: 'en',
    tags: ['evaluation', 'prompt-iterate', 'pro', 'system', 'multi'],
  },
  {
    subjectLabel: 'conversation prompt',
    roleName: 'Conversation Prompt Iteration Analysis Expert',
  },
  true
);
