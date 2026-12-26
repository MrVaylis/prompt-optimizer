import { createResultTemplate } from '../../builders';

export const template = createResultTemplate(
  {
    id: 'evaluation-basic-user-result',
    name: 'Оценка результата пользовательского промпта',
    description: 'Оценивает эффективность одного результата теста пользовательского промпта.',
    language: 'en',
    tags: ['evaluation', 'result', 'basic', 'user'],
  },
  {
    subjectLabel: 'user prompt',
    roleName: 'User Prompt Execution Evaluation Expert',
  }
);
