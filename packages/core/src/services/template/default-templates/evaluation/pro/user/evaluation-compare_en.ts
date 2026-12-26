import { createCompareTemplate } from '../../builders';

export const template = createCompareTemplate(
  {
    id: 'evaluation-pro-variable-compare',
    name: 'Сравнительная оценка промпта с переменными',
    description: 'Сравнивает промпт с переменными рабочего пространства по нескольким снимкам тестов.',
    language: 'en',
    tags: ['evaluation', 'compare', 'pro', 'user', 'variable'],
  },
  {
    subjectLabel: 'variable prompt',
    roleName: 'Variable Prompt Compare Evaluation Expert',
  }
);
