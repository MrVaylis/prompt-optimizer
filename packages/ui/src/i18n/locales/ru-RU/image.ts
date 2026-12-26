const messages = {
  "imageMode": {
    "text2image": "Текст в изображение",
    "image2image": "Изображение в изображение",
    "multiimage": "Несколько изображений",
    "text2imageDescription": "Генерируйте изображения по текстовому описанию",
    "image2imageDescription": "Преобразуйте существующие изображения",
    "multiimageDescription": "Генерируйте по нескольким исходным изображениям и промпту",
    "uploadRequired": "Для преобразования сначала загрузите изображение-образец"
  },
  "imageWorkspace": {
    "usage": {
      "tokens": "Расход токенов",
      "promptTokens": "Токены промпта",
      "imageTokens": "Токены изображений",
      "totalTokens": "Всего токенов",
      "input": "Вход",
      "output": "Выход",
      "image": "Изображение",
      "aspect": "Соотношение сторон",
      "tier": "Тариф",
      "thinkingTokens": "Токены рассуждения",
      "inference": "Вычисление",
      "pixels": "{width}×{height} пикс.",
      "seconds": "{value} с"
    },
    "input": {
      "originalPrompt": "Исходный промпт",
      "originalPromptPlaceholder": "Введите промпт генерации изображений для оптимизации",
      "multiImagePromptPlaceholder": "Используйте «Изображение 1 / Изображение 2 / Изображение 3», чтобы описать их связь и цель генерации",
      "image": "Изображение",
      "imageAlt": "Изображение {index}",
      "imageLabel": "Изображение {index}",
      "removeImageAriaLabel": "Удалить изображение {index}",
      "reorderImageAriaLabel": "Перетащите для изменения порядка изображения {index}",
      "multiImageHint": "Перетаскивайте карточки для изменения смыслового порядка изображений 1 / 2 / 3",
      "multiImageMinHint": "Добавьте ещё одно изображение для генерации",
      "multiImageReadyHint": "Перед генерацией загрузите как минимум два изображения",
      "selectImage": "Выбрать",
      "replaceImage": "Заменить",
      "replaceImageAriaLabel": "Заменить изображение",
      "requestSize": "Изображений: {count} · примерный объём запроса API: {size}",
      "requestSizeWillCompress": "Изображений: {count} · примерный объём запроса API: {size} · перед оптимизацией будут сжаты до ≈ {limit}",
      "optimizeTemplate": "Шаблон оптимизации",
      "templatePlaceholder": "Выберите шаблон",
      "textModel": "Текстовая модель",
      "modelPlaceholder": "Выберите модель",
      "optimizing": "Оптимизация…",
      "cancelOptimization": "Отменить оптимизацию",
      "optimizationCancelled": "Оптимизация отменена",
      "firstTokenTimeout": "Модель не вернула содержимое за 90 секунд. Проверьте сеть и возможности модели и повторите попытку.",
      "totalTimeout": "Оптимизация длилась более 3 минут и была остановлена. Частичный результат сохранён.",
      "optimizePrompt": "Оптимизировать промпт",
      "extractFromImage": "Изображение-образец",
      "extracting": "Извлечение",
      "extractCompleted": "Извлечение данных изображения завершено",
      "extractCompletedWithVariables": "Извлечение завершено. Инициализировано локальных переменных: {count}",
      "extractFailed": "Не удалось извлечь данные изображения"
    },
    "referenceImage": {
      "pickHint": "Выберите, перетащите или вставьте изображение-образец",
      "analyzing": "Анализ изображения-образца…",
      "generate": "Создать промпт",
      "replicateAction": "Воссоздать",
      "replicateActionDescription": "Создать многоразовый промпт по изображению-образцу и заменить текущий промпт",
      "styleLearnAction": "Перенять стиль",
      "styleLearnActionDescription": "Сохранив текущий объект, перенести стиль, композицию и цвета образца в текущий промпт",
      "styleLearnDisabledHint": "Сначала введите описание желаемого изображения",
      "processingStatus": "Обработка",
      "readyStatus": "Готово",
      "errorStatus": "Ошибка",
      "resultTitle": "Результат по образцу",
      "thumbnailAlt": "Миниатюра образца",
      "generatedPrompt": "Сгенерированный промпт",
      "variablePreview": "Извлечённые переменные",
      "noVariables": "Переменные ещё не извлечены",
      "applyToPrompt": "Применить к текущему промпту",
      "applySuccess": "Текущий промпт обновлён"
    },
    "generation": {
      "imageModel": "Графическая модель",
      "imageModelPlaceholder": "Выберите графическую модель",
      "compareMode": "Режим сравнения",
      "generating": "Генерация…",
      "generateImage": "Сгенерировать изображение",
      "processing": "Обработка",
      "validationFailed": "Выбранная конфигурация или модель не поддерживает операцию",
      "generateFailed": "Не удалось сгенерировать изображение",
      "missingRequiredFields": "Выберите графическую модель (в разделе «Подключения моделей → Изображения») и введите допустимый промпт",
      "missingVariables": "Отсутствующие или пустые переменные: {vars}",
      "forbiddenTemplateSyntax": "Синтаксис Mustache без экранирования (например, тройные скобки или теги с амперсандом) не поддерживается. Используйте обычные заполнители переменных.",
      "inputImageRequired": "Загрузите исходное изображение (обязательно для преобразования)",
      "multiImageUnsupported": "Эта модель не поддерживает несколько исходных изображений. Выберите совместимую графическую модель.",
      "generationCompleted": "Генерация изображения завершена",
      "serviceUnavailable": "Сервис генерации изображений недоступен"
    },
    "results": {
      "originalPromptResult": "Исходный промпт",
      "optimizedPromptResult": "Оптимизированный промпт",
      "testResult": "Результат теста",
      "download": "Скачать",
      "downloadFailed": "Не удалось скачать",
      "copyBase64": "Копировать Base64",
      "copyText": "Копировать текст",
      "copySuccess": "Скопировано",
      "copyError": "Не удалось скопировать",
      "textOutput": "Текстовый результат",
      "noOriginalResult": "Нет исходного результата",
      "noOptimizedResult": "Нет оптимизированного результата",
      "noGenerationResult": "Нет результата генерации",
      "noImageModelTitle": "Графическая модель не настроена",
      "noImageModelDescription": "Для генерации изображений нужно настроить графическую модель отдельно от текстовых.",
      "configureImageModel": "Настроить графическую модель"
    },
    "upload": {
      "title": "Загрузить изображение-образец",
      "dragText": "Нажмите или перетащите изображение для загрузки",
      "dropToUpload": "Перетащите для загрузки",
      "fileRequirements": "Поддерживаются PNG и JPEG до 50 МБ; крупные изображения подготавливаются автоматически",
      "uploadFailed": "Не удалось загрузить",
      "uploadSuccess": "Загрузка завершена",
      "preparedSuccess": "Изображение подготовлено для совместимости с моделью: {before} → {after}",
      "preparedBatchSuccess": "Изображений подготовлено для модели: {count}",
      "batchBudgetApplied": "Изображения-образцы сжаты для этого запроса. Примерный объём загрузки — {size}.",
      "processingFailed": "Не удалось подготовить изображение. Попробуйте выбрать меньший размер.",
      "confirmTitle": "Подтвердите обработку изображений",
      "confirmDescription": "Для соблюдения входных ограничений модели изображения будут масштабированы или перекодированы (количество: {count}). Размер файла может немного увеличиться.",
      "confirmItem": "{name}: {beforeSize}, {beforeDimensions} → {afterSize}, {afterDimensions}",
      "confirmAction": "Обработать и продолжить",
      "fileTypeNotSupported": "Поддерживаются только PNG и JPEG",
      "fileTooLarge": "Выбранное изображение не должно превышать 50 МБ",
      "readFailed": "Не удалось прочитать файл. Попробуйте снова"
    }
  },
  "image": {
    "capability": {
      "text2image": "Текст в изображение",
      "image2image": "Изображение в изображение",
      "multiImage": "Несколько изображений",
      "highResolution": "Высокое разрешение"
    },
    "step": {
      "basic": "Основная информация",
      "provider": "Выбор провайдера",
      "connection": "Настройка подключения",
      "model": "Выбор модели",
      "parameters": "Настройки параметров"
    },
    "config": {
      "basic": {
        "title": "Базовая конфигурация"
      },
      "name": {
        "label": "Название конфигурации",
        "placeholder": "Введите название конфигурации"
      },
      "displayName": {
        "label": "Название подключения",
        "placeholder": "Введите название подключения"
      },
      "enabled": {
        "label": "Состояние"
      },
      "enabledStatus": {
        "label": "Состояние"
      },
      "updateSuccess": "Конфигурация обновлена",
      "createSuccess": "Конфигурация создана",
      "saveFailed": "Не удалось сохранить конфигурацию",
      "loadFailed": "Не удалось загрузить конфигурации",
      "notFound": "Конфигурация не найдена",
      "incomplete": "Конфигурация модели не заполнена"
    },
    "provider": {
      "title": "Выбор провайдера",
      "section": "Конфигурация провайдера",
      "label": "Провайдер изображений",
      "placeholder": "Выберите провайдера",
      "loadFailed": "Не удалось загрузить провайдеров"
    },
    "connection": {
      "title": "Настройка подключения",
      "test": "Проверить подключение",
      "testing": "Проверка подключения…",
      "testSuccess": "Функция проверена успешно",
      "testFailed": "Проверка подключения не пройдена",
      "testError": "Ошибка проверки подключения",
      "functionTestTextToImage": "Тест генерации по тексту",
      "functionTestImageToImage": "Тест преобразования изображений",
      "testImagePreview": "Предпросмотр тестового изображения",
      "downloadSuccess": "Изображение скачано",
      "downloadFailed": "Не удалось скачать изображение",
      "apiKey": {
        "label": "Ключ API",
        "description": "Ключ аутентификации",
        "placeholder": "Введите ключ API"
      },
      "baseURL": {
        "label": "Базовый URL API",
        "description": "Базовый URL точки подключения сервиса",
        "placeholder": "https://api.example.com/v1"
      },
      "accountId": {
        "label": "ID аккаунта",
        "description": "ID аккаунта Cloudflare",
        "placeholder": "Введите ID аккаунта Cloudflare"
      },
      "organization": {
        "label": "Организация (необязательно)",
        "description": "ID организации OpenAI, если применимо",
        "placeholder": "org_xxx"
      },
      "validation": {
        "missing": "Отсутствуют обязательные поля: {fields}",
        "invalidType": "Поле {field} должно иметь тип {expected}, получен {actual}"
      },
      "configRequired": "Сначала настройте подключение"
    },
    "model": {
      "section": "Модель по умолчанию",
      "label": "Модель",
      "placeholder": "Выберите модель",
      "loading": "Загрузка моделей…",
      "refreshTooltip": "Обновить список моделей",
      "refreshDisabledTooltip": {
        "dynamicNotSupported": "Провайдер не поддерживает динамическую загрузку списка моделей",
        "connectionRequired": "Для обновления списка моделей требуется корректная конфигурация подключения"
      },
      "refreshSuccess": "Список моделей обновлён",
      "refreshError": "Не удалось обновить список моделей",
      "selectRequired": "Выберите модель для проверки",
      "count": "Моделей: {count}",
      "capabilities": "Возможности",
      "empty": "Нет подключений графических моделей. Добавьте подключение в разделе «Подключения моделей → Изображения»",
      "addFirst": "Добавить подключение графической модели",
      "staticLoaded": "Статические модели загружены",
      "noStaticModels": "Нет статических моделей",
      "staticLoadFailed": "Не удалось загрузить статические модели",
      "dynamicLoaded": "Динамические модели загружены",
      "dynamicFailed": "Не удалось загрузить динамические модели. Используется статический список",
      "connectionRequired": "Сначала заполните и проверьте параметры подключения",
      "refreshFailed": "Не удалось обновить модели",
      "quickSwitch": {
        "title": "Переключить текущую графическую модель",
        "placeholder": "Выбрать графическую модель",
        "modelTagTitle": "Нажмите для переключения модели этой конфигурации",
        "fetchFailed": "Не удалось загрузить графические модели: {error}. Можно выбрать локальную модель по умолчанию.",
        "updateSuccess": "Выбрана {model}",
        "updateFailed": "Не удалось переключить графическую модель: {error}"
      },
      "generationUnsupported": "Модель не поддерживает генерацию изображений",
      "notFound": "Выбранная модель не найдена",
      "refreshNotSupported": "Эта модель не поддерживает обновление списка моделей"
    },
    "parameters": {
      "noParameters": "У этой модели нет настраиваемых параметров",
      "advancedConfig": "Расширенная настройка параметров",
      "advancedConfigDescription": "Необязательно, переопределяет параметры модели по умолчанию"
    },
    "params": {
      "outputFormat": {
        "label": "Формат вывода",
        "description": "Выберите формат вывода или используйте заданный моделью",
        "png": "Изображение PNG",
        "gif": "Анимированный GIF"
      },
      "frameCount": {
        "label": "Количество кадров GIF",
        "description": "Необязательно, 2–16 кадров; параметр модели по умолчанию обычно равен 9 кадрам"
      },
      "frameDuration": {
        "label": "Задержка кадра GIF (мс)",
        "description": "Необязательно; меньшие значения ускоряют анимацию. По умолчанию обычно 200 мс на кадр"
      },
      "size": {
        "label": "Размер изображения",
        "description": "Разрешение или размер изображения, например 1024x1024"
      },
      "aspect_ratio": {
        "label": "Соотношение сторон",
        "description": "Соотношение сторон сгенерированного изображения"
      },
      "resolution": {
        "label": "Разрешение",
        "description": "Уровень разрешения сгенерированного изображения"
      },
      "quality": {
        "label": "Качество изображения",
        "description": "Качество изображения: auto (автоматическое), high (высокое), medium (среднее), low (низкое)"
      },
      "background": {
        "label": "Прозрачность фона",
        "description": "Фон изображения: auto (автоматический), transparent (прозрачный), opaque (непрозрачный)"
      },
      "negativePrompt": {
        "label": "Негативный промпт",
        "description": "Укажите содержимое, которое не должно появляться в сгенерированном изображении"
      },
      "promptExtend": {
        "label": "Расширение промпта",
        "description": "При включении модель автоматически расширит и оптимизирует промпт для улучшения результата"
      },
      "watermark": {
        "label": "Водяной знак",
        "description": "Добавлять ли водяной знак на сгенерированное изображение"
      },
      "seed": {
        "label": "Случайное зерно (seed)",
        "description": "Зерно генератора для воспроизводимости: одинаковое зерно даёт похожие изображения"
      },
      "count": {
        "label": "Количество генераций",
        "description": "Количество изображений, создаваемых за один запрос"
      },
      "style": {
        "label": "Стиль изображения",
        "description": "Художественный стиль сгенерированного изображения"
      }
    }
  },
  "toolCall": {
    "title": "Вызовы инструментов",
    "count": "Вызовов: {count}",
    "arguments": "Аргументы",
    "result": "Результат",
    "error": "Ошибка",
    "status": {
      "pending": "Ожидание",
      "success": "Успешно",
      "error": "Ошибка"
    }
  },
  "updater": {
    "title": "Обновления приложения",
    "checkForUpdates": "Проверить обновления",
    "currentVersion": "Текущая версия",
    "versionLoadFailed": "Не удалось загрузить версию",
    "downloadFailed": "Не удалось скачать",
    "dismiss": "Закрыть уведомление",
    "noStableVersionAvailable": "Стабильная версия недоступна",
    "noPrereleaseVersionAvailable": "Предварительная версия недоступна",
    "failedToGetStableInfo": "Не удалось получить сведения об обновлении стабильной версии",
    "failedToGetPrereleaseInfo": "Не удалось получить сведения об обновлении предварительной версии",
    "alreadyLatestStable": "Уже используется последняя стабильная версия ({version})",
    "alreadyLatestPrerelease": "Уже используется последняя предварительная версия ({version})",
    "stableDownloadFailed": "Не удалось скачать стабильную версию: {error}",
    "prereleaseDownloadFailed": "Не удалось скачать предварительную версию: {error}",
    "unknownError": "Неизвестная ошибка",
    "stable": "Стабильная",
    "prerelease": "Предварительная",
    "downloadFailedGeneric": "Ошибка скачивания ({type}): {error}",
    "warning": "Предупреждение",
    "info": "Информация",
    "versionIgnored": "Версия {version} пропущена",
    "checkFailed": "Ошибка проверки",
    "ignored": "Пропущено",
    "unignore": "Не пропускать",
    "latestVersion": "Последняя версия",
    "noPrereleaseAvailable": "Предварительных версий нет",
    "latestIsStable": "Последняя версия стабильная",
    "latestStableVersion": "Последняя стабильная версия",
    "latestPrereleaseVersion": "Последняя предварительная версия",
    "viewStable": "Открыть стабильную версию",
    "viewPrerelease": "Открыть предварительную версию",
    "allowPrerelease": "Получать предварительные обновления",
    "noUpdatesAvailable": "Установлена последняя версия",
    "checkNow": "Проверить обновления",
    "checking": "Проверка обновлений…",
    "checkingForUpdates": "Проверка обновлений…",
    "newVersionAvailable": "Доступна новая версия",
    "viewDetails": "Подробнее",
    "downloadUpdate": "Скачать обновление",
    "download": "Скачать",
    "updateAvailable": "Доступно обновление",
    "hasUpdate": "Доступно обновление",
    "details": "Подробности",
    "ignore": "Пропустить",
    "ignoreVersion": "Пропустить эту версию",
    "downloading": "Скачивание обновления…",
    "downloadingShort": "Скачивание…",
    "downloadComplete": "Скачивание завершено",
    "clickInstallToRestart": "Нажмите кнопку ниже, чтобы установить обновление и перезапустить приложение",
    "installAndRestart": "Установить и перезапустить",
    "updateError": "Не удалось обновить приложение",
    "downloadError": "Не удалось скачать",
    "installError": "Ошибка установки",
    "upToDate": "Установлена последняя версия",
    "devEnvironment": "Среда разработки: проверка обновлений отключена",
    "clickToCheck": "Нажмите для проверки обновлений",
    "viewOnGitHub": "Открыть на GitHub",
    "manualUpdateTitle": "Для macOS сейчас требуется ручное обновление",
    "manualUpdateDescription": "Текущая сборка macOS не подписана Apple Developer ID, поэтому встроенный механизм обновления не может её установить. Откройте страницу выпуска, скачайте DMG для своего Mac, закройте приложение, перетащите его в папку Applications и выберите Replace. Если macOS блокирует первый запуск, разрешите его в System Settings → Privacy & Security.",
    "updatePolicyUnavailableTitle": "Сейчас необходимо ручное обновление",
    "updatePolicyUnavailableDescription": "Не удалось подтвердить, что эта сборка поддерживает установку из приложения. Во избежание ошибки откройте страницу выпуска и установите пакет вручную.",
    "openReleasePage": "Открыть выпуск на GitHub",
    "openReleaseFailed": "Не удалось открыть страницу выпуска. Попробуйте позже.",
    "releasePageUnavailable": "Адрес страницы выпуска недоступен. Повторите проверку обновлений.",
    "noReleasesFound": "Выпуски не найдены. Возможно, версии ещё не публиковались.",
    "noStableReleasesFound": "Стабильные выпуски не найдены. Возможны только предварительные версии."
  }
} as const;

export default messages;
