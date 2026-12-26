# Наследие Docker MCP Руководство по серверу (только для совместимости)

> **Уведомление**: Этот документ охватывает унаследованную потоковую HTTP `/mcp` конечную точку, включенную в изображение Docker (3 только статические инструменты оптимизации). Он больше не получает новых функций и сохраняется только для обратной совместимости.
>
> Для новых настроек используйте сервер **redesigned MCP (`@prompt-optimizer/mcp-server`)**, который повторно использует существующие настольные или веб-модели, избранные и историю напрямую: 👉 **[MCP Интеграция Руководство](https://docs.always200.com/en/user/mcp-server/)**.

Изображение Prompt Optimizer Docker по-прежнему служит `/mcp` для существующих развертываний. Клиенты подключаются с помощью Streamable HTTP, а учетные данные модели настраиваются через переменные среды контейнера.

## 🎯 Особенности

- **Оптимизация пользовательской инструкции**: Оптимизация пользовательских инструкций для улучшения производительности LLM
- **Оптимизация системной инструкции**: Оптимизация системных инструкций для повышения производительности LLM
- **iterate-инструкция**: Итеративное улучшение зрелых инструкций на основе конкретных требований

<a id="quick-start"></a>

## Быстрый старт

### Запустите контейнер

Эта команда запускает веб-интерфейс и службу MCP.

```bash
# Basic deployment
docker run -d -p 8081:80 \
  -e VITE_OPENAI_API_KEY=your-openai-key \
  -e MCP_DEFAULT_MODEL_PROVIDER=openai \
  --name prompt-optimizer \
  linshen/prompt-optimizer

# Access URLs
# Web Interface: http://localhost:8081
# MCP Server: http://localhost:8081/mcp
```

## ⚙️ Переменная конфигурация среды

### Настройка API-ключа (API Key)

По меньшей мере один ключ API должен быть сконфигурирован:

```bash
# Choose one or more API keys
VITE_OPENAI_API_KEY=your-openai-key
VITE_GEMINI_API_KEY=your-gemini-key
VITE_DEEPSEEK_API_KEY=your-deepseek-key
VITE_GROK_API_KEY=your-xai-key
VITE_SILICONFLOW_API_KEY=your-siliconflow-key
VITE_ZHIPU_API_KEY=your-zhipu-key

# Custom API (e.g., Ollama)
VITE_CUSTOM_API_KEY=your-custom-key
VITE_CUSTOM_API_BASE_URL=http://localhost:11434/v1
VITE_CUSTOM_API_MODEL=qwen2.5:0.5b
```

### MCP Конфигурация сервера

```bash
# Preferred model provider (when multiple API keys are configured)
# Options: openai, gemini, anthropic, deepseek, grok, siliconflow, zhipu, dashscope, openrouter, modelscope, custom
MCP_DEFAULT_MODEL_PROVIDER=openai

# Log level (optional, default: debug)
# Options: debug, info, warn, error
MCP_LOG_LEVEL=info

# HTTP port (optional, default: 3000, not needed for Docker deployment)
MCP_HTTP_PORT=3000

# Default language (optional, default: zh)
# Options: zh, en
MCP_DEFAULT_LANGUAGE=zh
```

## Клиентские подключения

В клиенте, который поддерживает Streamable HTTP, введите `http://localhost:8081/mcp` для локального развертывания выше. Для удаленного развертывания используйте его достижимый HTTPS URL с тем же путем `/mcp`. Для подключения из Claude см. руководство по удаленному разъему [](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp).

## Тестирование и валидация

### Использование MCP Инспектора

MCP Инспектор является официальным инструментом тестирования:

```bash
npx @modelcontextprotocol/inspector
```

В веб-инспекторе UI:
1. Выберите способ транспортировки: `Streamable HTTP`
2. Сервер URL: `http://localhost:8081/mcp`
3. Нажмите «Подключить» для подключения к серверу
4. Тестировать доступные инструменты

## Устранение неполадок

### Распространённые проблемы

#### 1.Сбой запуска сервера

**Ошибка**: `Error: listen EADDRINUSE: address already in use`
Если порт 8081 хоста занят, используйте другое отображение, такое как `-p 8082:80`, и установите клиент URL на `http://localhost:8082/mcp`.

#### 2. Неверный API-ключ (API Key)

**Ошибка**: `No enabled models found`
**Решение**: Проверка API

```bash
# Ensure at least one valid API key is configured
echo $VITE_OPENAI_API_KEY
```

#### 3.Модельный поставщик Несоответствие

**Ошибка** Использование неправильной модели
**Решение**: Проверьте конфигурацию `MCP_DEFAULT_MODEL_PROVIDER`

```bash
# Ensure provider name is correct
MCP_DEFAULT_MODEL_PROVIDER=openai  # not OpenAI
```

#### 4. Docker Ошибка проверки подлинности 401

**Выдача**: После включения `ACCESS_PASSWORD` в развертывание Docker подключение MCP Инспектора не справляется с ошибкой 401

**Причина**: При включении защиты паролем в развертывании Docker Nginx обеспечивает базовую аутентификацию для всех маршрутов, включая маршрут `/mcp`

**Решения**:
- **Фиксированный (v1.4.0+)**: маршрут `/mcp` теперь сконфигурирован для обхода базовой аутентификации
- **Основы для более старых версий**:
  1. Не устанавливайте переменную среды `ACCESS_PASSWORD`
  2. Используйте сетевую изоляцию (например, только внутреннюю сеть)
  3. Экспозиция порта 3000: `docker run -p 3000:3000 ...`

**Технические детали**:
- Сам протокол MCP не поддерживает базовую аутентификацию HTTP
- Новая версия добавляет `auth_basic off;` для маршрута `/mcp` в `docker/nginx.conf`
- Доступ к веб-приложению остается защищенным паролем

### Логс

Запустите `docker logs prompt-optimizer`, чтобы прочитать журнал запуска контейнера.

## Больше ресурсов

- [MCP Официальная документация](https://modelcontextprotocol.io)
- [Docker MCP развертывание](../deployment/docker-mcp-integration.md)
- [Проект Домашняя страница](../../README.md)

## 🆘 Получить помощь

Если вы столкнулись с проблемами:

1. Проверьте раздел устранения неполадок в этом документе
2. Проверить проблемы проекта
3. Отправить новый вопрос, описывающий проблему
4. Свяжитесь с командой разработчиков
