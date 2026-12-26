# Многопользовательские модели Configuration Guide

## Обзор

Prompt Optimizer теперь поддерживает настройку неограниченного количества пользовательских моделей, позволяя одновременно использовать несколько локальных моделей или самостоятельно размещенных сервисов API.

## Возможности

- Поддержка неограниченного количества пользовательских моделей
- Автоматическое обнаружение и регистрация с помощью переменных среды
- Дружелюбный дисплей имени модели
- Полностью обратная совместимость с существующими конфигурациями
- Поддержка всех методов развертывания (Web, Desktop, Docker, MCP)

## Метод конфигурирования

### Изменяемый формат окружающей среды

Используйте следующий формат для настройки нескольких пользовательских моделей:

```bash
VITE_CUSTOM_API_KEY_<suffix>=your-api-key          # Required
VITE_CUSTOM_API_BASE_URL_<suffix>=your-base-url    # Required
VITE_CUSTOM_API_MODEL_<suffix>=your-model-name     # Required
VITE_CUSTOM_API_PARAMS_<suffix>=json-object-string # Optional extra request parameters
VITE_CUSTOM_API_HEADERS_<suffix>=json-object-string # Optional extra request headers
```

### Требования к конфигурации

- **Суффикс**: Только буквы (a-z, A-Z), цифры (0-9), подчеркивания (_), дефисы (-), максимум 50 символов
- **API_KEY**: Требуется для проверки подлинности API
- **BASE_URL**: Требуемая, API сервисная база URL
- **MODEL**: Требуемое название модели
- **PARAMS**: Факультативная строка объекта JSON, введенная в тело конечного запроса
- **HEADERS**: Факультативная строка объекта JSON, отправляемая в качестве заголовков запросов, предназначенная для заголовков шлюзов, таких как `x-auth-token` или `x-tenant-id`

### Примеры конфигурации

#### Пример 1: Местные модели Ollama

```bash
# Qwen 2.5 Model
VITE_CUSTOM_API_KEY_qwen25=ollama-dummy-key
VITE_CUSTOM_API_BASE_URL_qwen25=http://localhost:11434/v1
VITE_CUSTOM_API_MODEL_qwen25=qwen2.5:7b

# Qwen 3 Model
VITE_CUSTOM_API_KEY_qwen3=ollama-dummy-key
VITE_CUSTOM_API_BASE_URL_qwen3=http://localhost:11434/v1
VITE_CUSTOM_API_MODEL_qwen3=qwen3:8b
```

#### Пример 2: Облачные сервисы API

```bash
# Claude API
VITE_CUSTOM_API_KEY_claude=sk-ant-your-claude-key
VITE_CUSTOM_API_BASE_URL_claude=https://api.anthropic.com/v1
VITE_CUSTOM_API_MODEL_claude=claude-3-sonnet-20240229
VITE_CUSTOM_API_PARAMS_claude={"temperature":0.3,"top_p":0.8}

# Custom OpenAI Compatible Service
VITE_CUSTOM_API_KEY_custom=your-custom-api-key
VITE_CUSTOM_API_BASE_URL_custom=https://api.example.com/v1
VITE_CUSTOM_API_MODEL_custom=custom-model-name
VITE_CUSTOM_API_PARAMS_custom={"temperature":0.7,"top_p":0.9,"max_tokens":4096}
```

#### Пример 3: Смешанная конфигурация

```bash
# Local model
VITE_CUSTOM_API_KEY_local=dummy-key
VITE_CUSTOM_API_BASE_URL_local=http://localhost:11434/v1
VITE_CUSTOM_API_MODEL_local=llama2:7b

# Cloud service
VITE_CUSTOM_API_KEY_cloud=real-api-key
VITE_CUSTOM_API_BASE_URL_cloud=https://api.service.com/v1
VITE_CUSTOM_API_MODEL_cloud=gpt-4-turbo

# Development environment
VITE_CUSTOM_API_KEY_dev=dev-api-key
VITE_CUSTOM_API_BASE_URL_dev=https://dev-api.example.com/v1
VITE_CUSTOM_API_MODEL_dev=dev-model
VITE_CUSTOM_API_PARAMS_dev={"temperature":0.4}
```

### Дополнительные параметры запроса

`VITE_CUSTOM_API_HEADERS_<suffix>` полезен, когда шлюз предприятия требует дополнительной аутентификации или заголовков арендаторов, например:

```bash
VITE_CUSTOM_API_HEADERS_company='{"x-auth-token":"gateway-token","x-tenant-id":"team-a"}'
```

Конфигурация заголовка применяется только к пользовательскому API (OpenAI Совместимо). `Authorization` по-прежнему генерируется из ключа API, а `Content-Type` управляется клиентом и SDK.

`VITE_CUSTOM_API_PARAMS_<suffix>` полезно, когда вам нужно:

- устанавливают стандартные OpenAI-совместимые поля, такие как `temperature`, `top_p` или `max_tokens`
- пропускайте поля полезной нагрузки для конкретного поставщика, такие как NVIDIA NIM `chat_template_kwargs`
- Определить стабильные по умолчанию в конфигурации времени выполнения Docker вместо их повторного ввода в UI

Пример JSON полезной нагрузки:

```json
{
  "chat_template_kwargs": {
    "enable_thinking": true
  },
  "temperature": 0.6,
  "top_p": 0.95,
  "max_tokens": 16384
}
```

Примечания:

- `PARAMS` должна быть строка объекта JSON
- `model`, `messages` и `stream` зарезервированы и будут проигнорированы автоматически.
- `timeout` допускается и может быть использована для отмены запроса тайм-аута.
- `HEADERS` не может переопределять заголовки client/browser-managed, такие как `Authorization`, `Content-Type`, `Host` или `Cookie`
- для комплексных значений Docker Compose, оберните всю строку JSON в одиночные котировки

## Методы развертывания

### Веб-разработка среды

Создайте файл `.env.local` в корне проекта:

```bash
# Basic models
VITE_OPENAI_API_KEY=your-openai-key
VITE_GEMINI_API_KEY=your-gemini-key

# Custom models
VITE_CUSTOM_API_KEY_ollama=dummy-key
VITE_CUSTOM_API_BASE_URL_ollama=http://localhost:11434/v1
VITE_CUSTOM_API_MODEL_ollama=qwen2.5:7b
VITE_CUSTOM_API_PARAMS_ollama={"temperature":0.7}
```

### Docker Развертывание

#### Способ 1: Переменные среды

```bash
docker run -d -p 8081:80 \
  -e VITE_OPENAI_API_KEY=your-openai-key \
  -e VITE_CUSTOM_API_KEY_ollama=dummy-key \
  -e VITE_CUSTOM_API_BASE_URL_ollama=http://host.docker.internal:11434/v1 \
  -e VITE_CUSTOM_API_MODEL_ollama=qwen2.5:7b \
  -e 'VITE_CUSTOM_API_PARAMS_ollama={"temperature":0.7}' \
  -e VITE_CUSTOM_API_KEY_claude=your-claude-key \
  -e VITE_CUSTOM_API_BASE_URL_claude=https://api.anthropic.com/v1 \
  -e VITE_CUSTOM_API_MODEL_claude=claude-3-sonnet \
  -e 'VITE_CUSTOM_API_PARAMS_claude={"temperature":0.3,"top_p":0.8}' \
  --restart unless-stopped \
  --name prompt-optimizer \
  linshen/prompt-optimizer
```

#### Метод 2: Экологический файл

Создайте файл `.env`:

```bash
VITE_OPENAI_API_KEY=your-openai-key
VITE_CUSTOM_API_KEY_ollama=dummy-key
VITE_CUSTOM_API_BASE_URL_ollama=http://host.docker.internal:11434/v1
VITE_CUSTOM_API_MODEL_ollama=qwen2.5:7b
VITE_CUSTOM_API_PARAMS_ollama={"temperature":0.7}
VITE_CUSTOM_API_KEY_qwen3=your-qwen3-key
VITE_CUSTOM_API_BASE_URL_qwen3=http://host.docker.internal:11434/v1
VITE_CUSTOM_API_MODEL_qwen3=qwen3:8b
VITE_CUSTOM_API_PARAMS_qwen3={"temperature":0.6,"top_p":0.95}
```

Запустите файл окружения:

```bash
docker run -d -p 8081:80 --env-file .env \
  --restart unless-stopped \
  --name prompt-optimizer \
  linshen/prompt-optimizer
```

#### Способ 3: Docker Compose

Изменить `docker/docker-compose.yml`, чтобы добавить конфигурацию `env_file`:

```yaml
services:
  prompt-optimizer:
    image: linshen/prompt-optimizer:latest
    env_file:
      - .env  # Read environment variables from .env file
    ports:
      - "8081:80"
    restart: unless-stopped
```

Затем настройте переменные в файле `.env` (в том же виде, что и в методе 2).

### Десктопное приложение

Версия рабочего стола автоматически считывает переменные среды из системного файла или файла `.env.local`.

### MCP Сервер

Сервер MCP поддерживает все пользовательские конфигурации моделей и автоматически отображает переменные среды.

## Модель Name Display

Система автоматически преобразует имена суффиксов в дружественные названия дисплеев:

| суффикс | Название дисплея |
|--------|--------------|
| `qwen25` | QWEN25 |
| `claude_local` | Claude Местный |
| `my_model_v2` | Моя модель V2 |
| `test123` | Тест 123 |

## Расширенная конфигурация

### Suffix назвал лучшие практики

**Рекомендуемый**:
- `ollama` - локальный сервис Ollama
- `claude` - Claude API
- `qwen25` - Qwen 2.5 модель
- `local_llama` - местная модель Llama
- `dev_model` - Модель среды разработки

**Не рекомендуется**:
- `model.v1` - содержит точки
- `my model` - Содержит пробелы
- `test@api` - Содержит специальные символы

### Валидация конфигурации

Система автоматически проверяет конфигурации:

1. **Проверка формата суффикса** позволяет использовать только действительные символы
2. **Требуемая проверка полей**: обеспечивает наличие всех трех переменных среды
3. **URL Формат Проверка** Валидаты BASE_URL
4. **Обнаружение конфликтов**: Предотвращение конфликтов со встроенными именами моделей
5. **PARAMS Проверка формы**: Прием только объектов JSON для дополнительных параметров запроса

### Обработка ошибок

- **Неполная конфигурация**: Автоматически игнорируется, не влияет на другие модели
- **Недействительный суффикс**: конфигурация, пропущенная в журнал предупреждения
- **Дублированный суффикс**: более поздняя конфигурация перезаписывается
- **Проблемы сети**: Отдельные сбои модели не влияют на стабильность системы
- **Недействительный PARAMS JSON**: Дополнительные параметры игнорируются, но модель остается доступной

## Устранение неполадок

### Распространённые проблемы

#### В: Пользовательская модель не отображается в интерфейсе?

A: Проверьте следующее:
1. Все три переменные среды сконфигурированы правильно.
2. Имя суффикса следует правилам именования
3. Нет конфликтов со встроенными именами моделей
4. Приложение перезапущено после изменения конфигурации

#### В: Тест на подключение модели не срабатывает?

A: Проверить:
1. BASE_URL Доступно
2. API_KEY является действительным
3. MODEL имя в сервисе
4. Сетевое подключение – это нормально

#### В: Как проверить, правильно ли загружена конфигурация?

A: Проверьте консоль браузера или журналы приложений для:
```
[scanCustomModelEnvVars] Found X valid custom models: [model1, model2, ...]
[generateDynamicModels] Generated model: custom_modelname (Display Name)
```

Если вы настроили `PARAMS`, проверьте исходящую полезную нагрузку запроса в браузере DevTools, чтобы проверить наличие дополнительных полей.

### Оптимизация эффективности

- **Конфигурационное кэширование**: Конфигурации кэшируются при запуске, перезапуск необходим для изменений
- **Оптимизация проверки**: одноточечная валидация снижает избыточные проверки на 66%
- **Динамическая загрузка**: Модели загружаются по требованию для повышения производительности запуска

## Частые вопросы

### Q: Сколько пользовательских моделей можно настроить?

Теоретически неограниченный, но рекомендуется разумная конфигурация, основанная на фактических потребностях, чтобы избежать беспорядка UI.

### Q: Как удалить нежелательные пользовательские модели?

A: Удалите соответствующие переменные среды и перезапустите приложение.

### Q: Поддерживают ли пользовательские модели все функции?

A: Да, пользовательские модели поддерживают все функции, включая оптимизацию инструкций, тестирование сравнения и т. Д.

### В: Как настроить модели для разных сред?

A: Используйте различные суффиксы для разных сред:
```bash
# Production
VITE_CUSTOM_API_KEY_prod=prod-key
VITE_CUSTOM_API_BASE_URL_prod=https://prod-api.com/v1
VITE_CUSTOM_API_MODEL_prod=prod-model

# Development
VITE_CUSTOM_API_KEY_dev=dev-key
VITE_CUSTOM_API_BASE_URL_dev=https://dev-api.com/v1
VITE_CUSTOM_API_MODEL_dev=dev-model
```

## Технические подробности

- Формат ключа модели: `custom_<suffix>`
- Проверка конфигурации: автоматическая проверка формата суффикса, ключа API, baseURL и т.д.
- Допуск к ошибкам: индивидуальные ошибки конфигурации не влияют на другие модели
- Значения по умолчанию: разумные значения по умолчанию обеспечивают стабильность системы

## История изменений

- **v1.2.6**: исправления качества кода и оптимизация производительности
  - Исправленная ошибка конверсии сервера MCP для более точного отображения переменных среды
  - Оптимизированная логика проверки конфигурации с улучшением производительности на 66%
  - Разрешены конфликты интерфейсов ValidationResult, улучшена безопасность типов
  - Реализован поиск ключа динамической статической модели с автоматической синхронизацией
  - Все исправления тщательно протестированы для обеспечения согласованности между окружающей средой

- **v1.4.0**: поддержка нескольких пользовательских моделей
  - Полностью обратная совместимость с существующими конфигурациями
  - Поддержка всех методов развертывания
  - Добавлена валидация конфигурации и обработка ошибок
