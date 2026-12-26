import { createResultTemplate } from '../../builders';

export const template = createResultTemplate(
  {
    id: 'evaluation-pro-variable-result',
    name: 'Оценка результата промпта с переменными',
    description: 'Оценивает эффективность одного результата в режиме переменных.',
    language: 'en',
    tags: ['evaluation', 'result', 'pro', 'user', 'variable'],
  },
  {
    subjectLabel: 'variable prompt',
    roleName: 'Variable Prompt Execution Evaluation Expert',
  }
);
