export default {
  apiActivity: {
    title: 'Журнал API',
    active: 'Активных: {count}',
    recent: 'Последних операций: {count}',
    clear: 'Очистить завершённые',
    privacy: 'Только этапы и коды состояния. Не сохраняется после перезагрузки.',
    milliseconds: 'мс',
    dispatchCount: 'Вызовов адаптера: {count}',
    operations: {
      optimization: 'Оптимизация промпта', messageOptimization: 'Оптимизация сообщения',
      iteration: 'Доработка промпта', analysis: 'Анализ промпта',
      iterationAnalysis: 'Анализ доработки', resultAnalysis: 'Анализ результата', compareAnalysis: 'Сравнительный анализ',
    },
    stages: {
      started: 'Начало операции', serviceDispatch: 'Вызван сервис',
      providerDispatch: 'Запрос передан адаптеру', progress: 'Получен ответ или ход операции',
      succeeded: 'Результат получен', failed: 'Ошибка', cancelled: 'Отменено',
      unconfirmed: 'Операция закончилась без подтверждения результата',
    },
    errors: {
      configuration: 'Ошибка конфигурации', authentication: 'Ошибка доступа',
      rateLimit: 'Ограничение частоты запросов', connection: 'Ошибка соединения',
      timeout: 'Превышено время ожидания', provider: 'Ошибка API',
      invalidResponse: 'Некорректный ответ', unknown: 'Причина не определена',
    },
  },
} as const
