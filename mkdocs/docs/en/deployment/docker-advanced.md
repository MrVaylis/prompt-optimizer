# Расширенная настройка Docker

Эта страница охватывает расширенный шаблон конфигурации среды выполнения для пользовательских OpenAI-совместимых моделей в развертываниях Docker.

## Дополнительные параметры запросов для пользовательских моделей

Когда поставщику требуется больше, чем `apiKey`, `baseURL` и `model`, используйте:

```bash
VITE_CUSTOM_API_PARAMS_<suffix>=json-object-string
```

Пример:

```yaml
services:
  prompt-optimizer:
    image: linshen/prompt-optimizer:latest
    environment:
      VITE_CUSTOM_API_KEY_nvidia: nvapi-xxx
      VITE_CUSTOM_API_BASE_URL_nvidia: https://integrate.api.nvidia.com/v1
      VITE_CUSTOM_API_MODEL_nvidia: qwen/qwen3.5-397b-a17b
      VITE_CUSTOM_API_PARAMS_nvidia: '{"chat_template_kwargs":{"enable_thinking":true},"temperature":0.6,"top_p":0.95,"max_tokens":16384}'
```

## Какие возможности поддерживаются

- Стандартные поля запросов, такие как `temperature`, `top_p` и `max_tokens`
- Специфические поля для поставщиков, такие как NVIDIA NIM `chat_template_kwargs`
- стабильные по умолчанию среды выполнения, поставляемые Docker вместо ручного ввода UI

## Ограничения

- `PARAMS` должна быть строка объекта JSON
- Зарезервированные клавиши `model`, `messages` и `stream` игнорируются автоматически.
- `timeout` допускается и может использоваться для отмены тайм-аута запроса
- Недействительный JSON не нарушает конфигурацию модели; игнорируются только дополнительные параметры.

## Проверка

1. Запустите контейнер.
2. Выберите пользовательскую модель в UI.
3. Отправь сообщение.
4. Проверьте исходящий орган запроса в браузере DevTools.
