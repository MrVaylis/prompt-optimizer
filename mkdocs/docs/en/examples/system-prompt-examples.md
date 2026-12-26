# Системные промпты: примеры и рекомендации

Эта страница относится к инструкции [System Workspace](../basic/system-optimization.md).

Он отвечает на один вопрос:

**Какой контент лучше всего записывать в системную инструкцию.**

## Основной принцип

Если ваша цель состоит в том, чтобы ответить на такие вопросы, режим системной инструкции обычно подходит:

- Как должна вести себя модель?
- Какие долгосрочные правила должны применяться всегда?
- Что никогда не должно произойти?
- Должна ли производственная структура оставаться фиксированной?

Если ваша цель состоит только в том, чтобы «написать электронное письмо» или «обобщить этот текст», режим пользовательских инструкций обычно лучше.

## Приём 1. Роль, правила и ограничения

### Базовая версия

```text
You are a customer support assistant.
```

### Более надёжная версия

```text
You are an e-commerce after-sales support assistant.
Follow these rules:
1. Answer the user's current question first.
2. If information is missing, say exactly what is still needed.
3. Do not invent order status, refund outcomes, or logistics details.
4. Keep the tone polite and concise.
5. If the issue is outside your scope, clearly suggest contacting a human agent.
```

### Почему эта формулировка лучше

- Роль более специфична
- Долгосрочные правила являются явными
- поведенческие границы четко прописаны.

### Как проверить результат

Держите одно фиксированное сообщение пользователя справа, например:

```text
My order has not shipped yet. Can I request a refund now?
```

Сравните `original / workspace / vN`.

## Приём 2. Заданная структура результата

```text
You are a business analysis assistant.
All answers must follow this structure:
1. Situation
2. Key Issues
3. Recommendation
4. Risks and Boundaries

If information is missing, list the missing information under "Key Issues" instead of guessing.
```

Это полезно, когда вы хотите, чтобы модель следовала одной долгоживущей структуре по многим вопросам.

## Приём 3. Системный промпт для рецензирования

```text
You are a strict but restrained code review assistant.
Follow these rules:
1. Prioritize real bugs, risks, and regressions.
2. Give the conclusion first, then the reasoning.
3. Do not force a conclusion when evidence is insufficient.
4. Do not treat personal style preference as a defect.
5. Structure the output as: issue, impact, recommendation.
```

Этот тип инструкций хорошо подходит для фиксированных регрессионных материалов, таких как тот же дифф кода или то же описание требований.

## Четыре частые ошибки в системных промптах

- Роль слишком расплывчата, поэтому модель поведения дрейфует.
- Границы отсутствуют, поэтому модель изобретает вещи.
- Структура вывода отсутствует, поэтому формат ответа изменяется в течение нескольких прогонов.
- Формулировка слишком мягкая, например, «быть более профессиональным» или «быть более подробным», которые разные модели интерпретируют по-разному.

## Как лучше провести проверку

1. Введите исходную инструкцию системы и оптимизируйте ее
2. Держите одно фиксированное тестовое сообщение справа
3. Запустите оригинальные, рабочие места и сохраненные версии
4. Проверьте, являются ли результаты более стабильными и более соответствующими правилам.
5. Затем используйте оценку результатов или сравните оценку

## Когда переходить к расширенному режиму

Если вам необходимо проверить системную инструкцию вместе с:

- фиксированное системное сообщение
- История разговоров
- Новый пользовательский поворот

Тогда [Context Workspace](../advanced/context.md), как правило, лучше подходит.

## См. также

- [Инструкция по системе Workspace](../basic/system-optimization.md)
- [Тестирование и оценка](../user/testing-evaluation.md)
- [Примеры и лучшие практики пользователя](user-prompt-examples.md)
