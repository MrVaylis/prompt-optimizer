# Устранение неполадок Docker

Начните с проверки того, какой метод запуска и порт вы использовали:

- `docker run -p 8081:80 ...` Порт `8081`
- `docker compose --env-file .env -f docker/docker-compose.yml up -d` порт по умолчанию `28081`
- `docker compose -f docker/docker-compose.dev.yml up -d --build` порт по умолчанию `28082`

## Быстрая диагностика

```bash
docker ps -a
docker logs prompt-optimizer
curl http://localhost:<port>/
curl http://localhost:<port>/mcp
docker exec -it prompt-optimizer cat /usr/share/nginx/html/config.js
```

## Распространённые проблемы

### Страница не загружается
Проверьте состояние контейнера и журналы с `docker ps -a` и `docker logs prompt-optimizer` и подтвердите, что порт хоста еще не используется.

### Переменные окружения не применились
Контейнер записывает переменные `VITE_*` в `/usr/share/nginx/html/config.js` при запуске. Убедитесь, что имена переменных начинаются с `VITE_`, передаются в Compose/Docker и перезагружают контейнер (`docker compose down && docker compose up -d`), а затем жестко обновляют браузер.

### Из контейнера недоступны Ollama или другие сервисы хоста
Внутри контейнера `localhost` указывает на сам контейнер. Используйте вместо этого `http://host.docker.internal:11434/v1` (в Linux добавьте `extra_hosts: ["host.docker.internal:host-gateway"]`, который уже включен в `docker/docker-compose.dev.yml`).

### Сервис `/mcp` недоступен или Basic Auth блокирует доступ
Прокси Nginx `/mcp` для внутреннего процесса MCP (`localhost:3000`) и обходов `ACCESS_PASSWORD` Basic Auth на `/mcp`. Проверить `docker logs prompt-optimizer` и `/etc/supervisor/conf.d/supervisord.conf`, чтобы подтвердить, что Nginx и сервер MCP работают. Используйте MCP Inspector (`npx @modelcontextprotocol/inspector`), а не `curl` для проверки полных MCP рукопожатий.

## См. также

- [Базовый Docker Развертывание](docker-basic.md)
- [Расширенная конфигурация Docker](docker-advanced.md)
- [MCP Сервер](../user/mcp-server.md)
