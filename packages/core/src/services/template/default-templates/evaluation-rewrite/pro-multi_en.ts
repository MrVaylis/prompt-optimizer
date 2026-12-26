import { createEvaluationRewriteTemplate } from './builders';

export const template = createEvaluationRewriteTemplate(
  {
    id: 'evaluation-rewrite-pro-multi',
    name: 'Переработка промпта диалога по оценке',
    description: 'Перерабатывает системный промпт диалога рабочего пространства по результатам оценки.',
    language: 'en',
    tags: ['evaluation', 'rewrite', 'pro', 'multi'],
  },
  {
    subjectLabel: 'multi-message system prompt',
  }
);
