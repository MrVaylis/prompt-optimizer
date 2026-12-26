import { createEvaluationRewriteTemplate } from './builders';

export const template = createEvaluationRewriteTemplate(
  {
    id: 'evaluation-rewrite-basic-user',
    name: 'Переработка пользовательского промпта по оценке',
    description: 'Перерабатывает пользовательский промпт рабочего пространства по результатам оценки.',
    language: 'en',
    tags: ['evaluation', 'rewrite', 'basic', 'user'],
  },
  {
    subjectLabel: 'user prompt',
  }
);
