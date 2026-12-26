# Базовое развёртывание в Docker

В этом руководстве показано, как запускать Prompt Optimizer с Docker и как настраивать пользовательские OpenAI-совместимые модели с переменными среды выполнения.

## Быстрый старт {#quick-start}

```bash
docker run -d -p 8081:80 \
  --restart unless-stopped \
  --name prompt-optimizer \
  linshen/prompt-optimizer:latest
```

Откройте приложение на `http://localhost:8081`.

## Переменные окружения для пользовательских моделей

Пользовательские модели поддерживают следующие переменные времени выполнения:

```bash
VITE_CUSTOM_API_KEY_<suffix>=your-api-key
VITE_CUSTOM_API_BASE_URL_<suffix>=your-base-url
VITE_CUSTOM_API_MODEL_<suffix>=your-model-name
VITE_CUSTOM_API_PARAMS_<suffix>=json-object-string
```

Примечания:

- `KEY`, `BASE_URL` и `MODEL` требуются
- `PARAMS` является необязательным и должен быть строкой объекта JSON
- `PARAMS` вводится в конечный OpenAI-совместимый орган запроса
- Зарезервированные клавиши `model`, `messages` и `stream` игнорируются автоматически.

## Пример: Docker Run

```bash
docker run -d -p 8081:80 \
  -e VITE_CUSTOM_API_KEY_nvidia=nvapi-xxx \
  -e VITE_CUSTOM_API_BASE_URL_nvidia=https://integrate.api.nvidia.com/v1 \
  -e VITE_CUSTOM_API_MODEL_nvidia=qwen/qwen3.5-397b-a17b \
  -e 'VITE_CUSTOM_API_PARAMS_nvidia={"chat_template_kwargs":{"enable_thinking":true},"temperature":0.6,"top_p":0.95,"max_tokens":16384}' \
  --restart unless-stopped \
  --name prompt-optimizer \
  linshen/prompt-optimizer:latest
```

Это полезно для:

- стандартные OpenAI-совместимые поля, такие как `temperature`, `top_p` и `max_tokens`
- Специфические поля для поставщиков, такие как NVIDIA NIM `chat_template_kwargs`
- стабильные Docker по умолчанию, которые должны пережить сброс кэша браузера

## Пример: Docker Compose

```yaml
services:
  prompt-optimizer:
    image: linshen/prompt-optimizer:latest
    ports:
      - "8081:80"
    restart: unless-stopped
    environment:
      VITE_CUSTOM_API_KEY_nvidia: nvapi-xxx
      VITE_CUSTOM_API_BASE_URL_nvidia: https://integrate.api.nvidia.com/v1
      VITE_CUSTOM_API_MODEL_nvidia: qwen/qwen3.5-397b-a17b
      VITE_CUSTOM_API_PARAMS_nvidia: '{"chat_template_kwargs":{"enable_thinking":true},"temperature":0.6,"top_p":0.95,"max_tokens":16384}'
```

## Установка мобильного приложения (PWA)

Без `ACCESS_PASSWORD` производственное приложение может быть установлено из доверенного HTTPS или доверенного браузеру `localhost`. Простое LAN HTTP IP не соответствует требованию установки. Оффлайн-использование поддерживает чтение и редактирование сохраненных локальных рабочих пространств; запросы модели по-прежнему нуждаются в сетевом подключении.

Docker позволяет кэшировать общедоступные ресурсы сборки при сохранении времени выполнения `config.js`, API/model ответов и рабочего скрипта `sw.js` под `no-store`. Обновления активируются только после выбора **Сохранить и обновить**. Сохранить эти правила кэша при добавлении обратного прокси.

С `ACCESS_PASSWORD` остается доступным аутентифицированное онлайн-использование. Защищенная страница не поддерживает установку офлайн-оболочки и не показывает напоминание об установке. Не разоблачайте защищенный документ или конфигурацию времени выполнения с кэшем, чтобы включить установку.

## Проверка

1. Запустите контейнер.
2. Выберите пользовательскую модель в UI.
3. Отправь сообщение.
4. Проверьте полезную нагрузку запроса в браузере DevTools и подтвердите наличие дополнительных полей.

## Устранение неполадок

- Если `PARAMS` недействительно JSON, модель все равно загружается, но дополнительные параметры игнорируются.
- Если пользовательская модель не отображается, убедитесь, что все необходимые переменные используют один и тот же суффикс.
- Для сложных значений JSON в командах оболочки или композитных файлах оберните всю строку в единичные цитаты.
