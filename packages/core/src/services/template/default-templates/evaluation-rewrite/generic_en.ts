import { createEvaluationRewriteTemplate } from './builders';

export const template = createEvaluationRewriteTemplate(
  {
    id: 'evaluation-rewrite-generic',
    name: 'Переработка промпта по оценке',
    description: 'Перерабатывает промпт рабочего пространства по результатам оценки.',
    language: 'en',
    tags: ['evaluation', 'rewrite', 'generic'],
  },
  {
    subjectLabel: 'workspace prompt',
  }
);
