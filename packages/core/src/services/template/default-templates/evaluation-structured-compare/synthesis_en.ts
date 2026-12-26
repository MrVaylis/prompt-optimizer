import { createStructuredCompareTemplate } from './builders';

export const template = createStructuredCompareTemplate(
  {
    id: 'evaluation-structured-compare-synthesis-en',
    name: 'Объединение результатов структурированного сравнения',
    description: 'Объединяет результаты попарных структурированных сравнений.',
    language: 'en',
    tags: ['evaluation', 'structured-compare', 'synthesis'],
  },
  'synthesis'
);
