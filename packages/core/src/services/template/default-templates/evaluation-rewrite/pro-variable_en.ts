import { createEvaluationRewriteTemplate } from './builders';

export const template = createEvaluationRewriteTemplate(
  {
    id: 'evaluation-rewrite-pro-variable',
    name: 'Переработка промпта с переменными по оценке',
    description: 'Перерабатывает пользовательский промпт с переменными по результатам оценки.',
    language: 'en',
    tags: ['evaluation', 'rewrite', 'pro', 'variable'],
  },
  {
    subjectLabel: 'variable user prompt',
  }
);
