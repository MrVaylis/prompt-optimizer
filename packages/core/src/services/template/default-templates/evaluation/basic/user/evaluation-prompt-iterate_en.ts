import { createAnalysisTemplate } from '../../builders';

export const template = createAnalysisTemplate(
  {
    id: 'evaluation-basic-user-prompt-iterate',
    name: 'Оценка итерации пользовательского промпта',
    description: 'Оценивает пользовательский промпт с учётом требований к итерации.',
    language: 'en',
    tags: ['evaluation', 'prompt-iterate', 'basic', 'user'],
  },
  {
    subjectLabel: 'user prompt',
    roleName: 'User Prompt Iteration Analysis Expert',
  },
  true
);
