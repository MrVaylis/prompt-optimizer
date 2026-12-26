import { createCompareTemplate } from '../../builders';

export const template = createCompareTemplate(
  {
    id: 'evaluation-basic-user-compare',
    name: 'Сравнительная оценка пользовательского промпта',
    description: 'Сравнивает пользовательский промпт рабочего пространства по нескольким снимкам тестов.',
    language: 'en',
    tags: ['evaluation', 'compare', 'basic', 'user'],
  },
  {
    subjectLabel: 'user prompt',
    roleName: 'User Prompt Compare Evaluation Expert',
  }
);
