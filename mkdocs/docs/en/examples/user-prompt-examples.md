# Пользовательские промпты: примеры и рекомендации

Эта страница принадлежит к [Инструкции пользователя Workspace](../basic/user-optimization.md).

Он отвечает на один вопрос:

**как более четко сформулировать задачу.**

## Четыре распространённых способа улучшить промпт

- сделать задачу конкретной
- сделать выходной формат явным
- Отдельные жесткие ограничения в свой список
- Пишите требования типа «нет объяснений» или «нет объяснений».JSON "только" в виде четких правил

## Приём 1. От расплывчатой формулировки к конкретному заданию

### Базовая версия

```text
Write a poem.
```

### Более надёжная версия

```text
Write a seven-character regulated verse about autumn longing.
Requirements:
1. Eight lines total, seven characters per line.
2. Express emotion through imagery instead of slogan-like direct sentiment.
3. Keep the language restrained and delicate.
4. Output only the poem, with no extra explanation.
```

### Почему эта формулировка лучше

- Тема более ясная
- Форма и формат более понятны.
- Требование «без объяснения» является явным.

## Приём 2. Зафиксируйте структуру результата

### Базовая версия

```text
Organize this meeting content.
```

### Более надёжная версия

```text
Turn the following meeting content into a concise meeting summary.
Use this fixed structure:
1. Topic
2. Key decisions
3. Action items
4. Owners and deadlines

Requirements:
1. Do not miss explicit action items.
2. Do not invent decisions not mentioned in the source.
3. Write in concise professional English.
```

## Приём 3. Задайте строгий формат результата

### Базовая версия

```text
Analyze this feedback.
```

### Более надёжная версия

```text
Read the following user feedback and output JSON.

Required fields:
- sentiment: positive / neutral / negative
- summary: within 20 words
- issues: array of concrete issues
- suggestions: array of actionable recommendations

Requirements:
1. Output valid JSON only.
2. Do not add extra explanation.
3. If the source lacks evidence, do not invent details.
```

## Как тестировать пользовательские промпты

В `basic/user` общий испытательный поток:

1. Создайте рабочую версию слева
2. Выберите оригинал, рабочее место или сохраненную версию справа
3. запустить тестирование
4. сравнить, становятся ли выходы более полными, более совместимыми с форматом и менее склонными к дрейфу.

Поскольку исполняемый объект является самой инструкцией пользователя, этот режим обычно не требует дополнительного тестового текста справа.

## Когда использовать режим переменных

Если ваша инструкция содержит многоразовые слоты, такие как:

- `{{topic}}`
- `{{audience}}`
- `{{tone}}`
- `{{productName}}`

и вы планируете запустить одну и ту же структуру на многих входах, [Переменное рабочее пространство](../advanced/variables.md) обычно лучше подходит.

## См. также

- [Инструкция пользователя Workspace](../basic/user-optimization.md)
- [Тестирование и оценка](../user/testing-evaluation.md)
- [Творческое письмо](creative-writing.md)
- [Бизнес-коммуникации](business-communication.md)
- [Образовательная подготовка](educational-training.md)
