import { createEvaluationRewriteTemplate } from './builders';

export const template = createEvaluationRewriteTemplate(
  {
    id: 'evaluation-rewrite-basic-system',
    name: 'Переработка системного промпта по оценке',
    description: 'Перерабатывает системный промпт рабочего пространства по результатам оценки.',
    language: 'en',
    tags: ['evaluation', 'rewrite', 'basic', 'system'],
  },
  {
    subjectLabel: 'system prompt',
  }
);
