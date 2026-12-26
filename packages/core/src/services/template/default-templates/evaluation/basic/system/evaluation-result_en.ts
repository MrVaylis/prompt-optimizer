import { createResultTemplate } from '../../builders';

export const template = createResultTemplate(
  {
    id: 'evaluation-basic-system-result',
    name: 'Оценка результата системного промпта',
    description: 'Оценивает эффективность одного результата теста системного промпта.',
    language: 'en',
    tags: ['evaluation', 'result', 'basic', 'system'],
  },
  {
    subjectLabel: 'system prompt',
    roleName: 'System Prompt Execution Evaluation Expert',
  }
);
