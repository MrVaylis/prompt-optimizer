import { createStructuredCompareTemplate } from './builders';

export const template = createStructuredCompareTemplate(
  {
    id: 'evaluation-structured-compare-pair-judge-en',
    name: 'Оценка пары при структурированном сравнении',
    description: 'Оценивает одну пару при структурированном сравнении.',
    language: 'en',
    tags: ['evaluation', 'structured-compare', 'pair-judge'],
  },
  'pair-judge'
);
