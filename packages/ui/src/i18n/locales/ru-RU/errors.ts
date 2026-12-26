const messages = {
  "error": {
    "evaluation": {
      "validation": "Ошибка проверки оценки: {details}",
      "model_not_found": "Ошибка модели оценки: модель «{context}» отсутствует или отключена",
      "template_not_found": "Ошибка шаблона оценки: шаблон «{context}» не существует",
      "parse": "Ошибка разбора оценки: {details}",
      "execution": "Ошибка выполнения оценки: {details}"
    },
    "llm": {
      "api": "Ошибка API: {details}",
      "config": "Ошибка конфигурации: {details}",
      "validation": "Ошибка проверки: {details}",
      "initialization": "Ошибка инициализации: {details}",
      "api_key_required": "Ошибка оптимизации: ключ API не может быть пустым",
      "model_not_found": "Ошибка оптимизации: модель не найдена",
      "template_invalid": "Ошибка оптимизации: недопустимый формат промпта",
      "empty_input": "Ошибка оптимизации: промпт не может быть пустым",
      "optimization_failed": "Не удалось оптимизировать",
      "iteration_failed": "Не удалось доработать",
      "test_failed": "Тест не пройден",
      "model_key_required": "Ошибка оптимизации: ключ модели не может быть пустым",
      "input_too_long": "Ошибка оптимизации: входные данные слишком длинные"
    },
    "history": {
      "not_found": "Запись истории с ID «{context}» не найдена",
      "chain": "Ошибка цепочки истории: {details}",
      "record_not_found": "Запись не найдена: {details}",
      "storage": "Ошибка хранения истории: {details}",
      "validation": "Ошибка проверки записи: {details}"
    },
    "compare": {
      "validation": "Ошибка проверки входных данных: {details}",
      "calculation": "Ошибка расчёта сравнения: {details}"
    },
    "storage": {
      "read": "Ошибка чтения хранилища: {details}",
      "write": "Ошибка записи в хранилище: {details}",
      "delete": "Ошибка удаления из хранилища: {details}",
      "clear": "Ошибка очистки хранилища: {details}",
      "config": "Ошибка конфигурации хранилища: {details}"
    },
    "model": {
      "validation": "Ошибка проверки модели: {details}",
      "config": "Ошибка конфигурации модели: {details}"
    },
    "template": {
      "load": "Ошибка загрузки шаблона: {details}",
      "not_found": "Шаблон не найден: {context}",
      "validation": "Ошибка проверки шаблона: {details}",
      "cache": "Ошибка кэша шаблонов: {details}",
      "storage": "Ошибка хранения шаблона: {details}"
    },
    "prompt": {
      "optimization": "Ошибка оптимизации: {details}",
      "iteration": "Ошибка доработки: {details}",
      "test": "Ошибка тестирования: {details}",
      "service_dependency": "Ошибка зависимости сервиса: {details}"
    },
    "favorite": {
      "not_found": "Элемент избранного не найден: {context}",
      "already_exists": "Элемент уже в избранном",
      "category_not_found": "Категория не найдена: {context}",
      "validation": "Ошибка проверки: {details}",
      "storage": "Ошибка хранилища: {details}",
      "tag": "Ошибка тега: {details}",
      "tag_already_exists": "Тег уже существует: {context}",
      "tag_not_found": "Тег не найден: {context}",
      "migration": "Ошибка миграции: {details}",
      "import_export": "Ошибка импорта или экспорта: {details}"
    },
    "image": {
      "prompt_empty": "Промпт не может быть пустым",
      "config_id_empty": "ID конфигурации графической модели не может быть пустым",
      "config_not_found": "Конфигурация графической модели не найдена: {configId}",
      "config_not_enabled": "Конфигурация графической модели отключена: {configName}",
      "config_already_exists": "Конфигурация графической модели уже существует: {configId}",
      "config_does_not_exist": "Конфигурация графической модели не существует: {configId}",
      "config_invalid": "Недопустимая конфигурация графической модели: {details}",
      "api_key_required": "Для {providerName} требуется ключ API",
      "model_id_required": "Требуется ID модели",
      "config_provider_mismatch": "Провайдеры графической модели не совпадают: конфигурация={configProviderId}, адаптер={adapterProviderId}",
      "connection_config_missing_field": "Отсутствует обязательное поле подключения: {field}",
      "connection_config_invalid_field_type": "Поле подключения {field} должно иметь тип {expectedType}, получен {actualType}",
      "provider_not_found": "Провайдер графических моделей не найден: {providerId}",
      "dynamic_models_not_supported": "{providerName} не поддерживает динамическую загрузку списка моделей",
      "unsupported_test_type": "Неподдерживаемый тип теста: {testType}",
      "invalid_response_format": "Недопустимый формат ответа API",
      "base64_decoding_not_supported": "Декодирование Base64 в этой среде недоступно",
      "only_single_image_supported": "Поддерживается генерация только одного изображения",
      "text2image_input_image_not_allowed": "В режиме генерации по тексту исходное изображение недопустимо",
      "image2image_input_image_required": "В режиме преобразования требуется исходное изображение",
      "input_image_b64_required": "Исходное изображение должно быть в формате Base64",
      "input_image_url_not_supported": "URL исходного изображения не поддерживается (только Base64)",
      "input_image_invalid_format": "Недопустимый формат исходного изображения",
      "input_image_unsupported_mime": "Поддерживаются только PNG и JPEG (текущий формат: {mimeType})",
      "input_image_too_large": "Исходное изображение слишком большое (максимум {maxSizeMB} МБ)",
      "input_image_normalization_failed": "Не удалось подготовить изображение: {details}",
      "input_image_too_many": "Слишком много исходных изображений (максимум {maxCount}, получено {actualCount})",
      "model_not_support_text2image": "Модель не поддерживает генерацию по тексту: {modelName}",
      "model_not_support_image2image": "Модель не поддерживает преобразование изображений: {modelName}",
      "model_only_supports_image2image_need_input": "Модель поддерживает только преобразование изображений. Укажите исходное изображение: {modelName}",
      "generation_failed": "Не удалось сгенерировать изображение: {details}"
    },
    "context": {
      "not_found": "Контекст не найден: {context}",
      "minimum_violation": "Нельзя удалить последний контекст",
      "invalid_id": "Недопустимый ID контекста: {context}",
      "import_format": "Недопустимый формат импорта контекста: {details}",
      "invalid_store": "Недопустимое хранилище контекста: {details}",
      "storage": "Ошибка хранения контекста: {details}",
      "electron_api_unavailable": "Сервис контекста недоступен в этой среде"
    },
    "variable_extraction": {
      "validation": "Ошибка проверки извлечения переменных: {details}",
      "model_not_found": "Модель извлечения переменных не найдена: {context}",
      "parse": "Ошибка разбора извлечённых переменных: {details}",
      "execution": "Ошибка выполнения извлечения переменных: {details}"
    },
    "variable_value_generation": {
      "validation": "Ошибка проверки генерации значений переменных: {details}",
      "model_not_found": "Модель генерации значений переменных не найдена: {context}",
      "parse": "Ошибка разбора значений переменных: {details}",
      "execution": "Ошибка выполнения генерации значений переменных: {details}"
    },
    "import_export": {
      "export_failed": "Не удалось экспортировать: {details}",
      "import_failed": "Не удалось импортировать: {details}",
      "validation": "Ошибка проверки импорта или экспорта: {details}"
    },
    "data": {
      "invalid_json": "Недопустимый JSON: {details}",
      "invalid_format": "Недопустимый формат данных: {details}",
      "import_partial_failed": "Импорт завершён. Ошибок: {count}. {details}",
      "export_failed": "Не удалось экспортировать данные: {details}",
      "electron_api_unavailable": "Сервис данных недоступен в этой среде"
    },
    "core": {
      "ipc_serialization_failed": "Ошибка сериализации IPC: {details}"
    }
  }
} as const;

export default messages;
