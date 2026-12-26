# Prompt Optimizer 🚀

<div align="center">

Русский | [中文](README.zh-CN.md)

[![Звёзды GitHub](https://img.shields.io/github/stars/linshenkx/prompt-optimizer)](https://github.com/linshenkx/prompt-optimizer/stargazers)
![Пользователи расширения в Chrome Web Store](https://img.shields.io/chrome-web-store/users/cakkkhboolfnadechdlgdcnjammejlna?style=flat&label=Chrome%20Users&link=https%3A%2F%2Fchromewebstore.google.com%2Fdetail%2F%25E6%258F%2590%25E7%25A4%25BA%25E8%25AF%258D%25E4%25BC%2598%25E5%258C%2596%25E5%2599%25A8%2Fcakkkhboolfnadechdlgdcnjammejlna)

<a href="https://trendshift.io/repositories/13813" target="_blank"><img src="https://trendshift.io/api/badge/repositories/13813" alt="linshenkx%2Fprompt-optimizer | Trendshift" style="width: 250px; height: 55px;" width="250" height="55"/></a>

[![Лицензия](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)
[![Загрузки образа Docker](https://img.shields.io/docker/pulls/linshen/prompt-optimizer)](https://hub.docker.com/r/linshen/prompt-optimizer)
![Форки на GitHub](https://img.shields.io/github/forks/linshenkx/prompt-optimizer?style=flat)
[![Развернуть в Vercel](https://img.shields.io/badge/Vercel-indigo?style=flat&logo=vercel)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Flinshenkx%2Fprompt-optimizer)

[Сайт](https://always200.com) | [Веб-версия](https://prompt.always200.com) | [Библиотека промптов](https://garden.always200.com) | [Документация](https://docs.always200.com) | [Быстрый старт](#quick-start) | [Расширение Chrome](https://chromewebstore.google.com/detail/prompt-optimizer/cakkkhboolfnadechdlgdcnjammejlna)

[Первое знакомство](https://docs.always200.com/en/user/quick-start/) | [Разработчикам](docs/developer/development.md) | [Установка в Vercel](docs/user/deployment/vercel_en.md) | [Установка в Cloudflare](docs/user/deployment/cloudflare-pages_en.md) | [Руководство по MCP](https://docs.always200.com/en/user/mcp-server/) | [Документация в DeepWiki](https://deepwiki.com/linshenkx/prompt-optimizer) | [Документация в ZRead](https://zread.ai/linshenkx/prompt-optimizer)

</div>

<details open>
<summary><b>💖 Благодарности</b></summary>
<br>
<table>
  <tr>
    <td width="380" align="center">
      <a href="https://worldpane.com/?utm_source=github&utm_medium=readme&utm_campaign=prompt-optimizer">
        <img src="images/other/worldpane-silicon.webp" alt="Демонстрация живых обоев Worldpane" width="360" />
      </a>
    </td>
    <td>
      <p>Спасибо <a href="https://worldpane.com/?utm_source=github&utm_medium=readme&utm_campaign=prompt-optimizer"><b>Worldpane (живые обои с ИИ)</b></a> за поддержку проекта.</p>
      <p>В этом приложении для Windows и macOS можно взаимодействовать с объектами прямо на рабочем столе: расставлять их в сценах, как в небольшой песочнице, или создавать свои сцены по промптам, веб-графике и мини-играм. Можно использовать свой API-ключ (BYOK), локальные модели или необязательные кредиты магазина.</p>
      <p>Десятки интерактивных сцен бесплатны. Демонстрация доступна на <a href="https://worldpane.com/?utm_source=github&utm_medium=readme&utm_campaign=prompt-optimizer"><b>worldpane.com</b></a>.</p>
    </td>
  </tr>
</table>
</details>

## 📖 О проекте

Prompt Optimizer помогает точнее формулировать инструкции для моделей ИИ и проверять, улучшаются ли ответы после правки. Доступны веб-версия, настольное приложение, расширение Chrome и развёртывание в Docker.

Промпт можно написать с нуля, создать по шаблону, импортировать из файла или взять из [библиотеки промптов](https://garden.always200.com). В Prompt Optimizer его можно улучшить, проверить на модели, оценить и сохранить для повторного использования.

### 🎥 Демонстрация возможностей

https://github.com/user-attachments/assets/add424fc-bcc9-4d6b-8f07-1238f0b39266

<details>
<summary>📸 Снимки в полном разрешении: оптимизация, переменные и Арена</summary>
<br>
<div align="center">
  <p id="reviewer"><b>1. Оптимизация промпта: ясная инструкция и предсказуемая структура ответа</b></p>
  <p>Уточните цель, ограничения и формат результата. Сравните ответы одной модели на обе версии промпта и посмотрите, как изменились их структура и акценты.</p>
  <img src="images/product/2026-11/system-workspace-en.jpg" alt="Сравнение структуры ответов до и после оптимизации промпта" width="100%">
  <br>
  <p id="variables"><b>2. Шаблоны с переменными: одна инструкция для разных входных данных</b></p>
  <p>Вынесите изменяемые значения в переменные, а инструкции и ограничения оставьте общими. Сопоставьте ответы на несколько версий промпта и выберите ту, с которой модель отвечает кратко и соблюдает требования.</p>
  <img src="images/product/2026-11/variable-workspace-en.jpg" alt="Повторное использование шаблона с переменными и сравнение ответов" width="100%">
  <details>
    <summary>Результаты проверки с разными значениями переменных</summary>
    <img src="images/product/2026-11/variable-workspace-low-offer-en.jpg" alt="Сравнение ответов исходного и улучшенного промптов с разными значениями переменных" width="100%">
  </details>
  <br>
  <p id="arena"><b>3. Арена: одна задача для нескольких моделей</b></p>
  <p>Отправьте один промпт нескольким моделям. Чтобы выбрать модель для задачи, сравните качество ответов, их стиль и точность выполнения инструкции.</p>
  <img src="images/product/2026-11/arena-comparison-en.jpg" alt="Сравнение GPT-6.2 Astra, GPT-6.2 Sol и DeepSeek Flash на одной задаче в Арене" width="100%">
</div>
</details>

## ✨ Основные возможности

- 🎯 **Оптимизация:** улучшайте промпт одним нажатием, затем последовательно уточняйте его, чтобы повысить точность ответа.
- 📝 **Режимы работы:** системные и пользовательские промпты, шаблоны с переменными, диалоги из нескольких сообщений.
- ⚖️ **Арена:** сопоставляйте модели или их настройки на одном задании.
- 🔄 **Анализ и сравнительная оценка:** проверяйте сам промпт, оценивайте отдельный ответ или несколько результатов, чтобы понять, действительно ли правка помогла.
- 🤖 **Подключение моделей:** поддерживаются OpenAI, Gemini, DeepSeek, Grok, Zhipu AI, SiliconFlow, MiniMax и другие провайдеры.
- 🖼️ **Генерация изображений:** создавайте изображения по тексту (T2I), по одному (I2I) или нескольким референсам с помощью Gemini, Seedream, Grok и других моделей.
- 🎬 **Видео:** пишите и уточняйте промпты для роликов. В веб-версии и настольном приложении можно генерировать видео через Seedance или MiniMax Hailuo и сравнивать результаты.
- 🌱 **Источники промптов:** ручной ввод, шаблоны, локальные файлы и коды импорта из библиотеки.
- ⭐ **Избранное:** храните промпты с версиями, воспроизводимыми примерами, медиафайлами и ссылками на источники; открывайте их в подходящей рабочей области.
- 📊 **Расширенное тестирование:** переменные контекста, многоходовые диалоги и вызов функций.
- 🔒 **Хранение данных:** по умолчанию данные приложения остаются на устройстве, а запросы к моделям уходят настроенному провайдеру.
- 📱 **Платформы:** веб-версия, настольное приложение, расширение Chrome и Docker.
- 🔐 **Контроль доступа:** развёрнутую версию можно защитить паролем.
- 🧩 **Интеграция MCP:** подключите Claude Desktop, Codex, Cursor или другой клиент MCP через `@prompt-optimizer/mcp-server` (`stdio`). Используйте модели, историю и избранное из веб-версии или настольного профиля для оптимизации, A/B-тестов и сохранения результатов.

## 🚀 Расширенные возможности

### Создание изображений
- 🖼️ **Изображение по тексту (T2I):** создайте изображение по описанию.
- 🎨 **Изображение по референсу (I2I):** преобразуйте или улучшите изображение из локального файла.
- 🖼️ **Несколько референсов:** задавайте связи между объектами, роль порядка изображений и цель итоговой композиции.
- 🔌 **Модели:** поддерживаются Gemini, Seedream, Grok и другие модели генерации изображений.
- ⚙️ **Параметры:** настраивайте доступные конкретной модели размер, стиль и другие свойства.
- 📥 **Предпросмотр и скачивание:** просматривайте результаты по мере генерации и сохраняйте их.
- 🔄 **Перенос стиля:** извлекайте из референса стиль, композицию и палитру.

### Источники промптов и избранное
- 🌱 **Источники:** напишите промпт сами, используйте шаблон, локальный файл или [библиотеку промптов](https://garden.always200.com).
- 📥 **Импорт:** вместе с промптом можно импортировать метаданные, медиафайлы, примеры и привязку к источнику, если они есть.
- ⭐ **Повторное использование:** сохраняйте удачные промпты в избранное вместе с историей версий.
- 🔗 **Привязка к источнику:** отслеживайте происхождение промпта и храните воспроизводимые примеры. Источник указывать необязательно.
- 📦 **Полная резервная копия:** экспортируйте и импортируйте избранное со всеми связанными ресурсами.

### Расширенное тестирование
- 📊 **Переменные контекста:** определяйте свои переменные, заменяйте значения пакетно и просматривайте результат.
- 💬 **Многоходовые диалоги:** проверяйте, как промпт ведёт себя при последовательном обмене сообщениями.
- 🛠️ **Вызов функций:** тестируйте вызовы инструментов OpenAI и Gemini.
- 🔍 **Анализ и оценка:** в текстовых режимах доступны анализ промпта, оценка и сравнение результатов, а также переработка промпта по итогам оценки.

Руководства: [изображение по тексту](https://docs.always200.com/en/image/text2image-workspace/) · [изображение по референсу](https://docs.always200.com/en/image/image2image-workspace/) · [несколько референсов](https://docs.always200.com/en/image/multiimage-workspace/).

<a id="quick-start"></a>

## Быстрый старт

### 1. Веб-версия (рекомендуется)

Адрес: [https://prompt.always200.com](https://prompt.always200.com)

Веб-версия хранит данные приложения в вашем браузере и отправляет запросы непосредственно выбранному провайдеру. Подключите работающую текстовую модель в **Менеджере моделей** и пройдите [краткое руководство](https://docs.always200.com/en/user/quick-start/).

### 2. Развёртывание веб-версии

#### Развёртывание в Vercel
Способ 1. Разверните проект в своей учётной записи Vercel одним нажатием:
   [![Развернуть в Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Flinshenkx%2Fprompt-optimizer)

Способ 2. Создайте форк и импортируйте его в Vercel (рекомендуется):
   - Создайте форк проекта в своей учётной записи GitHub.
   - Импортируйте проект в Vercel.
   - Так можно отслеживать и переносить новые возможности и исправления исходного проекта.
- Настройте переменные окружения:
  - `ACCESS_PASSWORD`: пароль для ограничения доступа к сайту.
  - `VITE_OPENAI_API_KEY` и другие параметры моделей необязательны и подходят только для закрытого развёртывания. Не задавайте API-ключи публичному фронтенду через `VITE_*`: их значения доступны в файлах, которые загружает браузер.

Подробнее о порядке развёртывания и ограничениях:
- [Руководство по Vercel](docs/user/deployment/vercel_en.md)
- [Руководство по Cloudflare](docs/user/deployment/cloudflare-pages_en.md)

#### Развёртывание в Cloudflare

[![Развернуть в Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/linshenkx/prompt-optimizer)

Используйте кнопку Развертывание для Cloudflare для самой быстрой настройки публичного хранилища. Он создает репозиторий под вашей учетной записью GitHub/GitLab и развертывается с помощью Workers Builds. Для частных репозиториев или более строгого контроля доступа к репозиториям импортируйте свой собственный репозиторий вручную; сохраняйте команды развертывания по умолчанию и очищайте команду сборки, если Cloudflare автозаполняет `pnpm run build`, потому что `wrangler.jsonc` строит веб-интерфейс и публикует `packages/web/dist` в качестве статических активов.

Для управления доступом и аналитики на Cloudflare настройте Cloudflare Access и Cloudflare Web Analytics на панели инструментов Cloudflare.

### 3. Настольное приложение
Загрузите сборку рабочего стола для вашей платформы из [GitHub Releases](https://github.com/linshenkx/prompt-optimizer/releases). Используйте установщик `.exe` для Windows, изображение диска `.dmg` для macOS или `.AppImage` для Linux. Там, где доступно, архивы `.zip` можно извлечь и запустить напрямую.

Десктопное приложение может подключаться к локальным моделям, таким как Ollama и API провайдерам, которые ограничивают запросы браузера. Установщик Windows и Linux AppImage поддерживают обновления в приложении. На macOS приложение может проверять наличие обновлений. Загрузить и установить новую сборку из GitHub Релизов.

### 4. Расширение Chrome
1. Установите расширение из [Chrome Web Store](https://chromewebstore.google.com/detail/prompt-optimizer/cakkkhboolfnadechdlgdcnjammejlna). Из-за проверки обновлений в магазине версия может отставать от последней выпущенной.
2. Откройте Prompt Optimizer, нажав значок расширения.

### 5. Развёртывание в Docker
<details>
<summary>Команды для запуска в Docker</summary>

Задайте `ACCESS_PASSWORD`, чтобы защитить веб-интерфейс. Переменная `ACCESS_USERNAME` необязательна; по умолчанию используется `admin`.

```bash
# Run container (default configuration)
docker run -d -p 8081:80 --restart unless-stopped --name prompt-optimizer linshen/prompt-optimizer

# Run container (with API key configuration and password protection)
docker run -d -p 8081:80 \
  -e VITE_OPENAI_API_KEY=your_key \
  -e ACCESS_USERNAME=your_username \
  -e ACCESS_PASSWORD=your_password \
  --restart unless-stopped \
  --name prompt-optimizer \
  linshen/prompt-optimizer
```
</details>

### 6. Развёртывание через Docker Compose
<details>
<summary>Порядок запуска через Docker Compose</summary>

```bash
# 1. Clone the repository
git clone https://github.com/linshenkx/prompt-optimizer.git
cd prompt-optimizer

# 2. Copy the template and edit .env to set your own ACCESS_PASSWORD
#    and any model API keys used by the Compose service.
cp env.local.example .env

# 3. Start the service
docker compose --env-file .env -f docker/docker-compose.yml up -d

# 4. View logs
docker compose --env-file .env -f docker/docker-compose.yml logs -f
```

Включенный файл Compose обслуживает веб-приложение по адресу `http://localhost:28081` и MCP по адресу `http://localhost:28081/mcp`. Редактируйте файл [Compose](docker/docker-compose.yml), чтобы изменить порт хоста или какие переменные среды передаются в контейнер.
</details>

### 7. Интеграция MCP (Claude Desktop / Codex / Cursor)
<details>
<summary>Настройка MCP</summary>

С переработанным `@prompt-optimizer/mcp-server` (требуется Node.js 24-26), помощники AI могут напрямую повторно использовать существующие модели **рабочего стола или веб**, фавориты и историю для оптимизации инструкций, выполнения бок о бок тестов A/B, оценки результатов и сохранения результатов - без дублирования клавиш API.

#### Быстрая настройка (`stdio`)

```json
{
  "mcpServers": {
    "prompt-optimizer": {
      "command": "npx",
      "args": ["-y", "@prompt-optimizer/mcp-server"]
    }
  }
}
```

- **Профиль рабочего стола (по умолчанию)**: Запуск без дополнительных аргументов для повторного использования вашего локального профиля настольного приложения (работает даже при закрытии настольного приложения) или прохождение `--desktop-profile=<dir>`.
- **Рабочее пространство веб-сайта**: Дайте своему помощнику веб-приложение URL (`https://prompt.always200.com` или ваш собственный хостинг URL, или перейдите `--product-url=<url>`), откройте одноразовую ссылку авторизации в профиле целевого браузера и нажмите **Разрешить подключение**.

Подробнее: **[руководство по интеграции MCP](https://docs.always200.com/en/user/mcp-server/)**, включая устранение неполадок.

> **Заметка о наследстве**: Docker Потоковая HTTP `/mcp` конечная точка (3 статических инструмента оптимизации) сохраняется только для обратной совместимости и не получает новых функций. См. [Наследие Docker MCP](https://docs.always200.com/en/user/mcp-server/#legacy-docker-mcp).
</details>

## ⚙️ Настройка API-ключей (API Key)

<details>
<summary>Способы настройки API-ключей</summary>

### Способ 1. Через интерфейс (рекомендуется)

1. Откройте **Менеджер моделей** на верхней панели.
2. В разделе **Текстовые модели** нажмите **Добавить**. Выберите провайдера, введите его API-ключ и укажите доступную вашей учётной записи модель.
3. Нажмите **Проверить подключение**, затем **Создать**.

Установите по умолчанию соединения в **Advanced Parameters** в диспетчере моделей. Чтобы попробовать другую настройку для одного теста, откройте выпадение модели этого теста и настройте параметры, которые он раскрывает. См. [Выбор модели и параметры](https://docs.always200.com/en/basic/model-parameters/).

### Способ 2. Через переменные окружения
При запуске Docker укажите переменные окружения параметром `-e`:

```bash
-e VITE_OPENAI_API_KEY=your_key
-e VITE_GEMINI_API_KEY=your_key
-e VITE_DEEPSEEK_API_KEY=your_key
-e VITE_GROK_API_KEY=your_key
-e VITE_ZHIPU_API_KEY=your_key
-e VITE_SILICONFLOW_API_KEY=your_key

# Multiple Custom Models Configuration (Unlimited Quantity)
-e VITE_CUSTOM_API_KEY_ollama=dummy_key
-e VITE_CUSTOM_API_BASE_URL_ollama=http://localhost:11434/v1
-e VITE_CUSTOM_API_MODEL_ollama=qwen2.5:7b
```

> 📖 **Подробное руководство по конфигурации**: См. [Множественные пользовательские модели Документация](./docs/user/multi-custom-models_en.md) для полных методов конфигурации и расширенного использования

</details>

## Локальная разработка
Используйте Node.js 24 (24.22.1 или более поздней версии в серии 24.x) и pnpm 10.6.1. Подробности см. в руководстве по разработке [](docs/developer/development.md).

<details>
<summary>Команды локальной разработки</summary>

```bash
# 1. Clone the project
git clone https://github.com/linshenkx/prompt-optimizer.git
cd prompt-optimizer

# 2. Install dependencies
pnpm install

# 3. Start development server
pnpm dev               # Main development command: build core/ui and run web app
pnpm dev:fresh        # Complete reset and restart development environment
```
</details>

## 🗺️ План развития

- [x] Базовые возможности
- [x] Выпуск веб-версии
- [x] Выпуск расширения Chrome
- [x] Интернационализация
- [x] Оптимизация системных и пользовательских промптов
- [x] Выпуск настольного приложения
- [x] Выпуск сервиса MCP
- [x] Расширенный режим: управление переменными, тестирование контекста и вызов функций
- [x] Генерация изображений по тексту (T2I) и референсу (I2I)
- [x] Избранные промпты и управление шаблонами
- [ ] Управление рабочими областями и проектами

Актуальное состояние проекта см. в [отчёте о статусе](docs/project/project-status.md).

## 📖 Дополнительная документация

- [Указатель документации](docs/README.md): полный перечень материалов.
- [Руководство разработчика](docs/developer/technical-development-guide.md): стек технологий и правила разработки.
- [Параметры языковых моделей](docs/developer/llm-params-guide.md): расширенная настройка LLM.
- [Структура проекта](docs/developer/project-structure.md): каталоги и назначение компонентов.
- [Состояние проекта](docs/project/project-status.md): ход работ и планы.
- [Требования к продукту](docs/project/prd.md): функциональные требования.
- [Развёртывание в Vercel](docs/user/deployment/vercel_en.md): подробная инструкция.
- [Развёртывание в Cloudflare](docs/user/deployment/cloudflare-pages_en.md): веб-интерфейс на Workers или Pages.

## История звёзд GitHub

<a href="https://star-history.com/#linshenkx/prompt-optimizer&Date">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=linshenkx/prompt-optimizer&type=Date&theme=dark" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=linshenkx/prompt-optimizer&type=Date" />
   <img alt="Число звёзд на GitHub по времени" src="https://api.star-history.com/svg?repos=linshenkx/prompt-optimizer&type=Date" />
 </picture>
</a>

## Частые вопросы

<details>
<summary>Вопросы и ответы</summary>

### Проблемы подключения к API

#### 1. Почему после ввода API-ключа не удаётся подключиться к сервису модели?
**A**: Большинство сбоев подключения вызваны проблемами **Cross-Origin Resource Sharing (CORS)**. Поскольку этот проект является чистым фронтенд-приложением, браузеры блокируют прямой доступ к сервисам API из разных источников по соображениям безопасности. Модели сервисов будут отклонять прямые запросы от браузеров, если политики CORS не настроены правильно.

#### 2. Как устранить проблемы подключения к Ollama?
**A**: Ollama полностью поддерживает стандартный интерфейс OpenAI, просто настройте правильную политику CORS:
1. Установите переменную среды `OLLAMA_ORIGINS=*`, чтобы разрешить запросы любого происхождения.
2. Если проблемы сохраняются, установите `OLLAMA_HOST=0.0.0.0:11434` для прослушивания на любой адрес IP.

#### 3. Что делать с ограничениями CORS коммерческих API, например Nvidia DS API и ByteDance Volcano API?
**A**: Эти платформы обычно имеют строгие ограничения CORS.

1. **Использовать приложение для рабочего стола** (Самое рекомендуемое)
   - Настольное приложение не имеет ограничений CORS в качестве нативного приложения
   - Может напрямую подключаться к любому сервису API, включая локально развернутые модели
   - Обеспечивает наиболее полный и стабильный опыт работы с функциями
   - Скачать из [GitHub Releases](https://github.com/linshenkx/prompt-optimizer/releases)

2. **Использовать саморазвертывающийся API Proxy Service** (Профессиональное решение)
   - Развертывайте инструменты с открытым исходным кодом API aggregation/proxy, такие как OneAPI, NewAPI
   - Конечная точка API в настройках
   - Поток запросов: Браузер → Прокси-сервис → Модельный поставщик услуг
   - Полный контроль над политиками безопасности и разрешениями на доступ

**Примечание**: Все веб-версии (включая онлайн-версию, развертывание Vercel, развертывание Docker) являются чистыми фронтенд-приложениями и подвержены ограничениям браузера CORS. Только настольная версия или использование прокси-сервиса API может решить проблемы CORS.

#### 4. Почему веб-версия не подключается к локальной модели, например Ollama, хотя CORS уже настроен?
**A**: Это вызвано политикой безопасности браузера **Mixed Content**. По соображениям безопасности браузеры блокируют защищенные страницы HTTPS (например, онлайн-версию) от отправки запросов на небезопасные адреса HTTP (например, ваш локальный сервис Ollama).

**Решения**:
Чтобы обойти это ограничение, вам необходимо иметь приложение и API по одному и тому же протоколу (например, оба HTTP).
1. **Использование десктопной версии**: приложения для настольных компьютеров не имеют ограничений браузера и являются наиболее стабильным и надежным способом подключения к локальным моделям
2. **Использовать развертывание Docker (HTTP)**: Доступ через `http://localhost:8081`, как приложение, так и локальное использование Ollama HTTP
3. **Использовать расширение Chrome**: Расширения могут обходить некоторые ограничения безопасности в определенных ситуациях

### Проблемы настольного приложения в macOS

#### 5. Почему macOS считает приложение повреждённым или не может подтвердить разработчика?
**A**: Это связано с тем, что приложение не было подписано с сертификатом Apple Developer. Из-за высокой стоимости аккаунтов Apple Developer настольное приложение в настоящее время не подписано.

**Решение**:
Запустите следующую команду в Терминале, чтобы удалить атрибут карантина:

```bash
# For installed applications
xattr -rd com.apple.quarantine /Applications/PromptOptimizer.app

# For downloaded .dmg files (run before installation)
xattr -rd com.apple.quarantine ~/Downloads/PromptOptimizer-*.dmg
```

После запуска команды вы можете открыть приложение в обычном режиме.

</details>


## 🤝 Участие в разработке

<details>
<summary>Как внести изменения</summary>

1. Создайте форк репозитория.
2. Создайте ветку для своей задачи (`git checkout -b feature/AmazingFeature`).
3. Сохраните изменения в коммите (`git commit -m 'Add some feature'`).
4. Отправьте ветку в свой репозиторий (`git push origin feature/AmazingFeature`).
5. Откройте pull request.

При разработке в Cursor перед отправкой коммита рекомендуется:
1. Провести ревью по правилу «CodeReview».
2. Проверить по отчёту о ревью:
   - согласованность изменений;
   - качество кода и способ реализации;
   - покрытие тестами;
   - полноту документации.
3. Исправить обнаруженные недостатки перед отправкой.

</details>

## 👏 Участники разработки

Спасибо всем, кто участвовал в разработке проекта!

<a href="https://github.com/linshenkx/prompt-optimizer/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=linshenkx/prompt-optimizer" alt="Участники разработки" />
</a>

## 🙏 Благодарности

При разработке подхода к промптам и их структуре проект частично опирался на идеи [LangGPT](https://github.com/langgptai/LangGPT). Спасибо авторам и сообществу за то, что они открыто делятся наработками и продолжают исследования.

## 📄 Лицензия

Проект распространяется по лицензии [AGPL-3.0](LICENSE).

**Простыми словами**: Вы можете свободно использовать, изменять и коммерциализировать этот проект, но если вы превратите его в веб-сайт или услугу для других, вы должны поделиться своим исходным кодом.

<details>
<summary>👉 Подробнее об условиях</summary>

**Что разрешено:**
- ✅ Личное использование, обучение и исследования.
- ✅ Внутреннее использование компанией без публичного сервиса.
- ✅ Изменение кода для коммерческих проектов.
- ✅ Взимание платы за продукты и услуги.

**Что необходимо делать:**
- 📖 Предоставлять исходный код при распространении программного обеспечения или предоставлении сетевого сервиса.
- 📝 Сохранять уведомления об авторских правах.

**Главный принцип:** коммерческое использование разрешено, закрытое распространение изменённого исходного кода — нет.

</details>

---

Если проект полезен, поставьте ему звезду ⭐️

## 👥 Обратная связь

- Сообщите о проблеме в Issues.
- Предложите правку через pull request.
- Присоединитесь к группе обсуждения.
