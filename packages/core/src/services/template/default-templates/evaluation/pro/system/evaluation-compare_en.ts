import { createCompareTemplate } from '../../builders';

export const template = createCompareTemplate(
  {
    id: 'evaluation-pro-multi-compare',
    name: 'Сравнительная оценка промпта диалога',
    description: 'Сравнивает промпт диалога рабочего пространства по нескольким снимкам тестов.',
    language: 'en',
    tags: ['evaluation', 'compare', 'pro', 'system', 'multi'],
  },
  {
    subjectLabel: 'conversation prompt',
    roleName: 'Conversation Prompt Compare Evaluation Expert',
  }
);
