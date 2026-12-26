# Тестовая область Version/Model Выбор (первый базовый пользователь)

## 1. Предыстория.

В текущем рабочем пространстве `/basic/user`, правая сторона тестовой области неявно тестирует:

- "оригинал" = `session.prompt` (v0)
- «Оптимизированный» = `session.optimizedPrompt` (что бы ни было в оптимизированном редакторе)
- Модель = `session.selectedTestModelKey` (единая общая модель)

Это создает жесткую связь между тестовыми входами и текстовыми областями редактора.Пользователи хотят сравнивать произвольные версии (v0..vn), а также сравнивать одну и ту же версию под разными моделями.

## 2. Сфера охвата

Фаза 1 (этот док): реализуется только для `/basic/user`.

Вне сферы охвата для этапа 1:

- `/basic/system`, `/pro/*`, `/image/*` развертывание
- draft/unsaved Выбор текста
- ярлык «последние две версии» (можно добавить позже)

## 3. Требования

Функционально:

1. Каждая панель результатов испытаний имеет независимые селекторы:
   - версия инструкции v0..vn plus `latest`
   - Модельный ключ
2. Выбор по умолчанию v0 vs last(vn).
3. Режим сравнения выполняет оба теста параллельно.
4. Цепочка версий сессионно-скопированна и изолирована в подрежиме.

Нефункциональный:

- Обратно совместим с существующими сеансами.
- Missing/invalid Выбор версии должен грациозно отступать.
- Никакого нового «проекта» государства.

## 4. Текущие точки соприкосновения с осуществлением

- Рабочее пространство базового пользователя: `packages/ui/src/components/basic-mode/BasicUserWorkspace.vue`
- Базовая логика тестирования: `packages/ui/src/composables/workspaces/useBasicWorkspaceLogic.ts#handleTest`
- Сеансовый магазин: `packages/ui/src/stores/session/useBasicUserSession.ts`
- Тестирование компонентов UI:
  - `packages/ui/src/components/TestAreaPanel.vue`
  - `packages/ui/src/components/TestResultSection.vue`
  - `packages/ui/src/components/TestControlBar.vue`
- Типы цепей истории: `packages/core/src/services/history/types.ts`

## 5. Модель данных

### 5.1 Селективное значение

Используйте значение JSON-serializable Union:

```ts
// 0 represents v0.
// number >= 1 represents v1..vn.
// 'latest' follows the max version in the chain.
export type TestPanelVersionValue = 0 | number | 'latest'
```

### 5.2 Конфигурация перпанель

```ts
export interface TestPanelConfig {
  version: TestPanelVersionValue
  modelKey: string
}

export interface BasicUserTestPanelsConfig {
  original: TestPanelConfig
  optimized: TestPanelConfig
}
```

### 5.3 Изменения в магазине сеансов (основной пользователь)

Добавить в `BasicUserSessionState`:

```ts
testPanels?: BasicUserTestPanelsConfig
```

Добавьте помощников по обновлению (точные имена могут различаться):

- `updateTestPanelVersion(panel: 'original'|'optimized', v: TestPanelVersionValue)`
- `updateTestPanelModel(panel: 'original'|'optimized', modelKey: string)`

Сохраняйте их внутри существующего предпочтительного ключа `session/v1/basic-user`.

### 5.4 Миграция/дефолты

При восстановлении состояния сеанса:

- Если отсутствует `testPanels` (сессия наследства):
  - `original.version = 0`
  - `optimized.version = 'latest'`
  - `original.modelKey = parsed.selectedTestModelKey || fallbackModelKey`
  - `optimized.modelKey = parsed.selectedTestModelKey || fallbackModelKey`

Если какой-либо выбранный ключ модели не находится в включенных моделях, примените существующую стратегию резервного копирования (первая включенная модель).

## 6 Версия Resolver

Во время тестирования (не во время рендеринга) решите выбор в фактический текст инструкции.

Вводы:

- `v0Prompt: string` (от `session.prompt`)
- `chainVersions: PromptRecord[]` (от `logic.currentVersions`)
- `selected: TestPanelVersionValue`

Алгоритм:

1. Если `selected === 0`: вернитесь `v0Prompt`.
2. Пусть `latestRecord = max(chainVersions, by record.version)`.
3. Если `selected === 'latest'`:
   - Возврат `latestRecord.optimizedPrompt`, если присутствует
   - Возвращение `v0Prompt`
4. Если `selected` - это число >= 1:
   - Найти запись с `record.version === selected`
   - Если найдено, верните его `optimizedPrompt`
   - Обратно в последний (этап 3)

Примечание: версии цепочки истории начинаются с 1, поэтому v0 всегда внешний.

## 7. UI Дизайн (основной пользователь)

### 7.1 Контрольное размещение

Чтобы избежать двусмысленности, поместите селекторы в каждый заголовок карты результата:

- Оригинальный заголовок результата: Выбор версии + Выбор модели
- Оптимизированный заголовок результата: выбор версии + выбор модели

Основной TestControlBar сохраняет:

- Сравнение Mode Moggle
- Кнопка запуска теста

### 7.2 Изменения компонентов

`TestResultSection.vue`:

- Добавить дополнительные слоты заголовка:
  - `original-header-extra`
  - `optimized-header-extra`
  - `single-header-extra` (необязательно)

Оформите их рядом с заголовком (и записью оценки before/after).

`TestAreaPanel.vue`:

- Пройдите через эти слоты от `TestAreaPanel` до `TestResultSection`.

`BasicUserWorkspace.vue`:

- Составьте список вариантов версии:
  - всегда включать `v0`
  - включите `latest`, если цепь существует (по-прежнему разрешена, если она пуста; она падает обратно)
  - `v1..vn`, полученный из `logic.currentVersions`
- Свяжите `v-model` каждого выбранного состояния в магазине сеансов `testPanels`.
- Удалите использование слота для базового пользователя; вместо этого предоставьте выбор модели для каждой панели через новые слоты заголовка.

### 7.3 Названия

Сохраните существующие названия i18n, но добавьте информацию о выборе для ясности, например.

- `原始提示词结果 (v0)`
- `优化后提示词结果 (latest=v6)`

Это может быть реализовано посредством вычисления `originalResultTitle` и `optimizedResultTitle` из выбранных значений.

## 8. Исполнение тестов (основной пользователь)

Обновите обработчик тестов для `/basic/user`, чтобы он больше не зависел от текстовых редакторов.

Сравните режим ON:

- Решите оба текста команд (left/right) с помощью решателя.
- Выполните оба теста параллельно:
  - левое использование `testPanels.original.modelKey`
  - Правильное использование `testPanels.optimized.modelKey`
- Поток приводит к существующей форме `testResults`:
  - `originalResult/originalReasoning`
  - `optimizedResult/optimizedReasoning`

Сравните режим OFF:

- Проведите только «оптимизированный» тест.

## 9. Выравнивание оценки

Текущая логика оценки предполагает:

- originalPrompt/optimizedPrompt - оцениваемые инструкции
- originalResult/optimizedResult - соответствующие выходы

После этого изменения обработчик оценки в `BasicUserWorkspace.vue` должен быть связан с:

- `originalPrompt = resolvedPrompt(original panel)`
- `optimizedPrompt = resolvedPrompt(optimized panel)`

Таким образом, «сравнительная оценка» отражает фактически выбранные версии.

## 10. Краеугольные дела

1. Исторической цепочки пока нет (только v0):
   - `latest` означает v0.
2. Выбранной фиксированной версии больше не существует:
   - Вернемся к последней.
3. Недействительный/недоступный ключ модели:
   - Вернемся к первой модели.
4. Пользователь выбирает одну и ту же версию и одну и ту же модель с обеих сторон:
   - Допускается; результаты должны быть идентичными, если дисперсия провайдера не указана.

## 11. План осуществления (основной пользователь)

1. Продлить `useBasicUserSession` с `testPanels` сохраняющимися дефолтами по состоянию и миграции.
2. Добавьте слоты заголовка в `TestResultSection` и пройдите в `TestAreaPanel`.
3. Реализуйте селекторы в `BasicUserWorkspace` и свяжитесь с магазином сеансов.
4. Обновление выполнения теста для решения инструкций путем выбора и запуска параллельно.
5. Обязательные инструкции обработчика оценки к решенным инструкциям.
6. Обновление unit/integration/e2e тестов для базового пользователя по мере необходимости.
