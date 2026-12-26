const messages = {
  "common": {
    "loading": "Загрузка…",
    "save": "Сохранить",
    "cancel": "Отмена",
    "confirm": "Подтвердить",
    "retry": "Повторить",
    "delete": "Удалить",
    "edit": "Редактировать",
    "copy": "Копировать",
    "fullscreen": "На весь экран",
    "create": "Создать",
    "update": "Обновить",
    "search": "Поиск",
    "settings": "Настройки",
    "language": "Язык",
    "templates": "Шаблоны",
    "history": "История",
    "close": "Закрыть",
    "test": "Проверить",
    "enable": "Включить",
    "disable": "Отключить",
    "all": "Все",
    "enabled": "Включено",
    "disabled": "Отключено",
    "add": "Добавить",
    "remove": "Удалить",
    "title": "Название",
    "description": "Описание",
    "lastModified": "Последнее изменение",
    "noDescription": "Нет описания",
    "builtin": "Встроенный",
    "custom": "Пользовательский",
    "currentTemplate": "Текущий шаблон",
    "use": "Использовать",
    "expand": "Развернуть",
    "collapse": "Свернуть",
    "hide": "Скрыть",
    "clear": "Очистить",
    "workspaceTools": "Инструменты рабочего пространства",
    "promptGarden": {
      "title": "Сад промптов",
      "discover": "Найти промпты в саду",
      "importPrompt": "Импортировать промпт из сада",
      "importFavorite": "Импортировать в избранное",
      "importTitle": "Импорт промпта из сада",
      "importHint": "Вставьте код импорта, скопированный из сада промптов, или ссылку с параметром importCode.",
      "importFavoriteTitle": "Импорт в избранное из сада промптов",
      "importFavoriteHint": "Вставьте код импорта или ссылку из сада промптов. После импорта откроется подтверждение сохранения в избранное.",
      "importPlaceholder": "Введите код импорта",
      "text2ImageGuideTitle": "Найдите промпты для генерации изображений в саду",
      "text2ImageGuideHint": "Для начала просмотрите промпты в саду или вставьте код импорта в это рабочее пространство.",
      "image2ImageGuideTitle": "Найдите промпты для преобразования изображений в саду",
      "image2ImageGuideHint": "Если нужно выбрать направление редактирования, просмотрите промпты в саду или вставьте код импорта в это рабочее пространство.",
      "noExampleImage": "Нет примера изображения",
      "imageLoadFailed": "Не удалось загрузить изображение",
      "recommended": "Рекомендуемые",
      "all": "Все",
      "searchPrompts": "Поиск по названиям, промптам или категориям",
      "loadMore": "Загрузить ещё",
      "loadFailed": "Не удалось загрузить промпты",
      "noResults": "Промпты не найдены",
      "itemCount": "Промптов: {count}",
      "openGarden": "Открыть сад",
      "inspirationTrigger": "Вдохновение",
      "inspirationStartTitle": "Начать с идеи",
      "inspirationTitle": "Найти вдохновение",
      "loadingSuggestions": "Поиск идей…",
      "refreshSuggestions": "Обновить предложения",
      "browseMore": "Посмотреть ещё",
      "noSuggestions": "Сейчас предложений нет. Откройте сад или вставьте код импорта.",
      "useShort": "Использовать",
      "replaceImportShort": "Заменить импорт",
      "discoverShort": "Найти",
      "importShort": "Вставить код",
      "importingStatus": "Импорт промпта и изображений из сада промптов…"
    },
    "clearContent": "Очистить содержимое",
    "clearContentWillLabel": "Удаляются:",
    "clearContentWill": "промпты, производные результаты, результаты тестов, временные переменные",
    "clearContentKeepLabel": "Сохраняются:",
    "clearContentKeep": "выбранные модели, шаблоны и настройки компоновки",
    "createdAt": "Дата создания",
    "version": "V{version}",
    "actions": "Действия",
    "optimize": "Оптимизировать",
    "iterate": "Доработать",
    "system": "Система",
    "user": "Пользователь",
    "basic": "Базовый",
    "context": "Контекст",
    "copySuccess": "Скопировано в буфер обмена",
    "copyFailed": "Не удалось скопировать",
    "appName": "Prompt Optimizer",
    "selectFile": "Выбрать файл",
    "exporting": "Экспорт…",
    "importing": "Импорт…",
    "number": "Число",
    "integer": "Целое число",
    "optional": "Необязательно",
    "content": "Содержимое",
    "noContent": "Нет содержимого",
    "clickToEdit": "Нажмите для редактирования",
    "generating": "Генерация…",
    "generatingReasoning": "Рассуждение…",
    "copyContent": "Копировать содержимое",
    "copyAll": "Копировать всё",
    "focus": "Фокус",
    "expandReasoning": "Развернуть рассуждение",
    "collapseReasoning": "Свернуть рассуждение",
    "success": "Успешно",
    "error": "Ошибка",
    "warning": "Предупреждение",
    "info": "Информация",
    "download": "Скачать",
    "deleteConfirmation": "Вы уверены, что хотите удалить это?",
    "editingDisabledDuringStream": "Редактирование недоступно во время генерации содержимого",
    "markdown": "Отобразить",
    "text": "Текст",
    "switchToTextView": "Переключиться в режим обычного текста",
    "switchToMarkdownView": "Переключиться в режим отображения Markdown",
    "copied": "Скопировано",
    "render": "Отобразить",
    "htmlPreview": "Предпросмотр HTML",
    "previewFailed": "Не удалось выполнить предпросмотр",
    "outputStop": "Остановить",
    "outputCancelled": "Генерация остановлена. Полученное содержимое сохранено.",
    "outputFailed": "Не удалось завершить генерацию. Полученное содержимое сохранено.",
    "outputCapacity": "Достигнут локальный предел объёма вывода. Полученное содержимое сохранено.",
    "outputSourceFallback": "Отображается полный исходный текст в пределах доступных ресурсов.",
    "source": "Исходный текст",
    "reasoning": "Рассуждение",
    "compare": "Сравнить",
    "moveUp": "Переместить вверх",
    "moveDown": "Переместить вниз",
    "preview": "Предпросмотр",
    "import": "Импорт",
    "export": "Экспорт",
    "next": "Далее"
  },
  "actions": {
    "copy": "Копировать",
    "fullscreen": "На весь экран"
  },
  "copyOpen": {
    "copyOnly": "Только скопировать",
    "copyAndOpen": "Скопировать и открыть {platform}",
    "selectAction": "Выберите действие при копировании",
    "openFailed": "Скопировано, но открыть платформу не удалось",
    "platforms": {
      "chatgpt": "ChatGPT",
      "claude": "Claude",
      "gemini": "Gemini",
      "deepseek": "DeepSeek"
    }
  },
  "nav": {
    "home": "Главная",
    "dashboard": "Панель управления",
    "promptOptimizer": "Prompt Optimizer",
    "modelManager": "Подключения моделей",
    "history": "История",
    "templates": "Шаблоны",
    "dataManager": "Управление данными",
    "favorites": "Библиотека избранного",
    "advancedMode": "Расширенный режим",
    "variableManager": "Управление переменными",
    "tools": "Инструменты",
    "about": "О программе",
    "basicMode": "Базовый",
    "contextMode": "Контекст",
    "imageMode": "Изображение",
    "videoMode": "Видео",
    "modeTooltips": {
      "basic": "Быстрая оптимизация и проверка отдельного пользовательского или системного промпта",
      "context": "Создавайте повторно используемые шаблоны с {'{{'}variable{'}}'} или оптимизируйте сообщения диалога",
      "image": "Создавайте, оптимизируйте и сравнивайте промпты для генерации, преобразования и объединения изображений",
      "video": "Создавайте, восстанавливайте по образцу и оптимизируйте видеопромпты со сравнением результатов",
      "arena": "Сравнивайте реальные результаты моделей или наборов параметров при одинаковом промпте и входных данных"
    }
  },
  "about": {
    "title": "Prompt Optimizer",
    "website": "Сайт",
    "websiteLabel": "always200.com",
    "documentation": "Документация",
    "documentationLabel": "docs.always200.com"
  },
  "docHelp": {
    "openInDocs": "Открыть в документации",
    "expandDetails": "Показать полное руководство",
    "collapseDetails": "Показать краткий обзор",
    "topics": {
      "chooseWorkspace": {
        "title": "Выбор рабочего пространства",
        "tooltip": "Сравните рабочие пространства (пользовательский промпт, системный промпт, переменные, контекст и т. д.)"
      },
      "testingEvaluation": {
        "title": "Тестирование и оценка",
        "tooltip": "Разберитесь в различиях между редактированием слева и тестированием и оценкой справа"
      },
      "models": {
        "title": "Подключения моделей",
        "tooltip": "Узнайте, как настроить подключения текстовых, графических и видеомоделей и их параметры по умолчанию"
      },
      "templates": {
        "title": "Шаблоны оптимизации",
        "tooltip": "Узнайте, как работают встроенные и пользовательские шаблоны оптимизации и доработки"
      },
      "variables": {
        "title": "Управление переменными",
        "tooltip": "Узнайте об отличиях и синтаксисе глобальных, временных и предопределённых переменных"
      },
      "context": {
        "title": "Контекст и диалоги",
        "tooltip": "Узнайте, как управлять сообщениями диалога, переменными контекста и инструментами"
      },
      "arena": {
        "title": "Арена",
        "tooltip": "Узнайте, как сравнивать модели или параметры на одном промпте"
      },
      "data": {
        "title": "Управление данными и резервное копирование",
        "tooltip": "Узнайте о локальном импорте и экспорте, облачных копиях и кодах импорта"
      },
      "text2imageWorkspace": {
        "title": "Генерация изображений из текста",
        "tooltip": "Узнайте, как оптимизировать промпты генерации изображений, воссоздавать изображения по образцу и сравнивать результаты"
      },
      "image2imageWorkspace": {
        "title": "Преобразование изображений",
        "tooltip": "Узнайте, как оптимизировать промпты редактирования и сравнивать результаты для одного исходного изображения"
      },
      "multiimageWorkspace": {
        "title": "Работа с несколькими изображениями",
        "tooltip": "Узнайте о порядке изображений 1 и 2 и сравнении результатов генерации"
      },
      "videoWorkspace": {
        "title": "Рабочее пространство видео",
        "tooltip": "Узнайте, как составлять видеопромпты, воссоздавать ролики по образцу и сравнивать результаты"
      }
    }
  },
  "settings": {
    "title": "Настройки",
    "advancedMode": "Включить расширенные возможности",
    "advancedModeTooltip": "Включает пользовательские переменные и расширенное управление диалогами",
    "advancedModeActive": "Расширенные возможности включены",
    "language": "Настройки языка",
    "languageSwitcher": {
      "label": "Переключить язык",
      "ariaLabel": "Переключить язык ({language})",
      "languages": {
        "zh-CN": "简体中文",
        "zh-TW": "繁體中文",
        "en-US": "Русский"
      }
    },
    "theme": "Настройки темы",
    "apiSettings": "Настройки API",
    "about": "О программе"
  },
  "theme": {
    "title": "Настройки темы",
    "light": "Светлая",
    "dark": "Тёмная",
    "blue": "Синяя",
    "classic": "Бежевая",
    "green": "Зелёная",
    "purple": "Фиолетовая"
  },
  "toast": {
    "error": {
      "serviceInit": "Сервис не инициализирован. Попробуйте позже",
      "optimizeFailed": "Не удалось оптимизировать",
      "iterateFailed": "Не удалось доработать",
      "compareFailed": "Не удалось выполнить сравнительный анализ",
      "noVersionsToCompare": "Недостаточно версий для сравнения",
      "noPreviousVersion": "Нет предыдущей версии для сравнения",
      "loadChainFailed": "Не удалось загрузить историю оптимизации",
      "historyUnavailable": "Сервис истории недоступен",
      "invalidVersion": "Недопустимая версия",
      "testFailed": "Тест не пройден",
      "testError": "При тестировании возникла ошибка",
      "loadTemplatesFailed": "Не удалось загрузить шаблоны",
      "initFailed": "Ошибка инициализации: {error}",
      "loadModelsFailed": "Не удалось загрузить список моделей",
      "initModelSelectFailed": "Не удалось инициализировать выбор модели",
      "initTemplateSelectFailed": "Не удалось инициализировать выбор шаблона",
      "loadHistoryFailed": "Не удалось загрузить историю",
      "clearHistoryFailed": "Не удалось очистить историю",
      "historyChainDeleteFailed": "Не удалось удалить запись истории",
      "historyRestoreFailed": "Не удалось восстановить историю: {error}",
      "selectTemplateFailed": "Не удалось выбрать шаблон: {error}",
      "noOptimizeTemplate": "Сначала выберите шаблон оптимизации",
      "noOptimizeModel": "Сначала выберите модель оптимизации",
      "noIterateTemplate": "Сначала выберите шаблон доработки",
      "incompleteTestInfo": "Заполните все данные для тестирования",
      "favoriteNotInitialized": "Избранное не инициализировано",
      "noContentToSave": "Нет содержимого для сохранения",
      "noDefaultTemplate": "Не удалось загрузить шаблон по умолчанию",
      "optimizeProcessFailed": "Ошибка оптимизации",
      "promptServiceUnavailable": "Сервис оптимизации недоступен",
      "testProcessError": "Ошибка в ходе тестирования",
      "initTemplateFailed": "Не удалось инициализировать выбор шаблона",
      "appInitFailed": "Не удалось запустить приложение. Обновите страницу или обратитесь в поддержку",
      "loadRecordFailed": "Не удалось загрузить содержимое версии",
      "promptGardenImportFailed": "Не удалось импортировать из сада промптов"
    },
    "success": {
      "optimizeSuccess": "Оптимизация завершена",
      "iterateComplete": "Доработка завершена",
      "iterateSuccess": "Доработка прошла успешно",
      "modelSelected": "Модель выбрана: {name}",
      "templateSelected": "Выбран шаблон {type}: {name}",
      "historyClear": "История очищена",
      "historyChainDeleted": "Запись истории удалена",
      "historyLoaded": "История загружена",
      "exitCompare": "Режим сравнения выключен",
      "compareEnabled": "Режим сравнения включён",
      "optimizeAndApply": "Оптимизировано и применено ({version})",
      "versionApplied": "Применено к диалогу",
      "chainAutoRestored": "Цепочка оптимизации автоматически восстановлена из истории",
      "imageHistoryRestored": "История изображений восстановлена",
      "conversationRestored": "Весь диалог восстановлен из истории",
      "imageFavoriteLoaded": "Промпт изображения загружен из избранного",
      "favoriteLoaded": "Промпт загружен в поле ввода",
      "promptGardenImportSuccess": "Импортировано из сада промптов",
      "localEditSaved": "Сохранено в новой версии",
      "testComplete": "Тест завершён",
      "optimizeCompleteNoHistory": "Оптимизация промпта завершена (сервис истории недоступен)",
      "iterateCompleteNoHistory": "Доработка завершена (сервис истории недоступен)"
    },
    "warn": {
      "loadOptimizeTemplateFailed": "Не удалось загрузить сохранённый шаблон оптимизации",
      "loadIterateTemplateFailed": "Не удалось загрузить сохранённый шаблон доработки"
    },
    "warning": {
      "cannotOptimizeRole": "Нельзя оптимизировать сообщения с ролью {role}",
      "saveHistoryFailed": "Не удалось сохранить историю",
      "patchApplyFailed": "Не удалось автоматически применить исправление. Внесите правку вручную.",
      "messageNotFound": "Сообщение не найдено",
      "noVersionSelected": "Выберите версию для применения",
      "noContentToApply": "Нет содержимого для применения",
      "messageNotFoundInSnapshot": "История восстановлена, но оптимизированное сообщение не найдено",
      "restoredFromLegacyHistory": "Восстановлено из прежней истории (только оптимизированное сообщение)",
      "messageNotFoundInCurrentConversation": "Оптимизированное сообщение отсутствует в текущем диалоге. Восстановление невозможно",
      "optimizeCompleteButHistoryFailed": "Оптимизация завершена, но не удалось сохранить историю. Управление версиями временно недоступно",
      "iterateCompleteButHistoryFailed": "Доработка завершена, но не удалось сохранить историю. Управление версиями временно недоступно",
      "promptGardenExampleInputImageLoadFailed": "Не удалось загрузить пример исходного изображения. Проверьте конфигурацию CORS для /prompt-assets в саду промптов.",
      "promptGardenExampleInputImagesPartialLoadFailed": "Не удалось загрузить некоторые примеры исходных изображений. Проверьте конфигурацию CORS для /prompt-assets в саду промптов.",
      "promptGardenFavoriteSaveFailed": "Импорт из сада промптов выполнен, но сохранение в избранное не удалось.",
      "startupRepair": "При запуске автоматически устранены проблемы локального хранилища: {count}.",
      "chunkLoadRefreshConfirm": "Доступна новая версия. Чтобы продолжить, обновите страницу (история и настройки сохранятся). Обновить сейчас?",
      "chunkLoadRefreshDeclined": "Обновление отменено. Некоторые функции могут работать некорректно."
    },
    "info": {
      "modelUpdated": "Модель обновлена",
      "templateSelected": "Шаблон выбран",
      "optimizationModeAutoSwitched": "Автоматически выбран режим оптимизации промпта {mode}",
      "switchedToImageMode": "Автоматически выбран режим изображений",
      "switchedToFunctionMode": "Автоматически выбран режим {mode}",
      "multiTurnOptimizationPrompt": "Оптимизация диалога (сообщений: {count})"
    }
  },
  "log": {
    "info": {
      "initializing": "Инициализация…",
      "initBaseServicesStart": "Запуск основных сервисов…",
      "templateList": "Список шаблонов",
      "createPromptService": "Создание сервиса промптов…",
      "initComplete": "Инициализация завершена",
      "templateSelected": "Шаблон выбран"
    },
    "error": {
      "initBaseServicesFailed": "Не удалось запустить основные сервисы"
    }
  },
  "accessibility": {
    "labels": {
      "contextEditor": "Редактор контекста",
      "statisticsToolbar": "Панель статистики",
      "editorMain": "Основная область редактора",
      "editorTabs": "Вкладки редактора",
      "messageCount": "Количество сообщений",
      "variableCount": "Количество переменных",
      "messagesTab": "Вкладка сообщений",
      "messagesPanel": "Панель сообщений",
      "messagesList": "Список сообщений",
      "conversationMessages": "Сообщения диалога",
      "messageItem": "Элемент сообщения",
      "templatesPanel": "Панель шаблонов",
      "templateCard": "Карточка шаблона",
      "toolCount": "Количество инструментов",
      "variablesPanel": "Панель переменных",
      "emptyMessages": "Нет сообщений",
      "messageIcon": "Значок сообщения",
      "addFirstMessage": "Кнопка добавления первого сообщения",
      "emptyTemplates": "Нет шаблонов",
      "emptyVariables": "Нет переменных"
    },
    "descriptions": {
      "contextEditor": "Редактирование и управление контекстом диалога и инструментами",
      "messagesTab": "Вкладка управления сообщениями диалога"
    },
    "liveRegion": {
      "modalOpened": "Диалоговое окно открыто",
      "modalClosed": "Диалоговое окно закрыто",
      "tabChanged": "Вкладка изменена",
      "focusMoved": "Фокус на {label}",
      "focusTrapped": "Фокус ограничен текущей областью",
      "focusReleased": "Ограничение фокуса снято"
    }
  }
} as const;

export default messages;
