import { createCompareTemplate } from '../../builders';

export const template = createCompareTemplate(
  {
    id: 'evaluation-basic-system-compare',
    name: 'Сравнительная оценка системного промпта',
    description: 'Сравнивает системный промпт рабочего пространства по нескольким снимкам тестов.',
    language: 'en',
    tags: ['evaluation', 'compare', 'basic', 'system'],
  },
  {
    subjectLabel: 'system prompt',
    roleName: 'System Prompt Compare Evaluation Expert',
  }
);
