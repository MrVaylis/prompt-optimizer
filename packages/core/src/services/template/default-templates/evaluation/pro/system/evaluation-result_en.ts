import { createResultTemplate } from '../../builders';

export const template = createResultTemplate(
  {
    id: 'evaluation-pro-multi-result',
    name: 'Оценка результата промпта диалога',
    description: 'Оценивает эффективность одного результата в режиме диалога.',
    language: 'en',
    tags: ['evaluation', 'result', 'pro', 'system', 'multi'],
  },
  {
    subjectLabel: 'conversation prompt',
    roleName: 'Conversation Prompt Execution Evaluation Expert',
  }
);
