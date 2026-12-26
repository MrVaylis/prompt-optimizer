# Примеры для художественных текстов

Большинство творческих заданий по написанию начинаются в инструкции пользователя Workspace [](../basic/user-optimization.md).Как только вы повторно используете одну и ту же структуру по темам, переместите ее в [Переменное рабочее пространство](../advanced/variables.md).

## Пример 1. Короткое стихотворение или миниатюра (`basic/user`)

**Прежде чем**:

```text
Write a poem
```

**После**

```text
Write a modern short poem about light rain on a spring night.
Requirements:
1. Keep it within 12 lines.
2. Use fresh, restrained imagery—avoid clichés.
3. Convey mood through concrete details instead of explaining the theme.
4. Output only the poem.
```

## Пример 2. Шаблон начала рассказа (`pro/variable`)

```text
Write the opening of a story in {{pov}} point of view.
Theme: {{theme}}
Tone: {{tone}}

Requirements:
1. Introduce conflict or tension in the first paragraph.
2. Start with a concrete scene rather than exposition.
3. Keep it under {{word_limit}} words and end with a hook.
```

## Пример 3. Постоянный авторский стиль (`basic/system`)

Поместите стоячий голос в команду **Система**:

```text
You are a fiction writer known for restrained prose, vivid sensory details, and subtle subtext. Never explain the moral directly.
```

Затем проверьте различные идеи истории в правой стороне **Тестовый текст** и сравните версии бок о бок.

## См. также

- [Инструкция пользователя Workspace](../basic/user-optimization.md)
- [Переменное рабочее пространство](../advanced/variables.md)
- [Тестирование и оценка](../user/testing-evaluation.md)
