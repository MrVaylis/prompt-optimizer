import { createAnalysisTemplate } from '../../builders';

export const template = createAnalysisTemplate(
  {
    id: 'evaluation-basic-system-prompt-iterate',
    name: 'Оценка итерации системного промпта',
    description: 'Оценивает системный промпт с учётом требований к итерации.',
    language: 'en',
    tags: ['evaluation', 'prompt-iterate', 'basic', 'system'],
  },
  {
    subjectLabel: 'system prompt',
    roleName: 'System Prompt Iteration Analysis Expert',
  },
  true
);
