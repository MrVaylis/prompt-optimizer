# Примеры для обучения

Используйте [Инструкция пользователя Workspace](../basic/user-optimization.md) для одноразовых уроков и викторин, и [Переменное рабочее пространство](../advanced/variables.md) при создании многоразовых контуров курса по темам и уровням навыков.

## Пример 1. План практикума (`basic/user`)

**Прежде чем**:

```text
Design a training course
```

**После**

```text
Design a 2-hour hands-on workshop outline on "Project Management Basics for New Hires".
Requirements:
1. Audience: beginners with no prior PM experience.
2. Output sections: Learning Objectives, Modules, Time Allocation, Practical Exercise.
3. Focus on real workplace scenarios rather than textbook theory.
```

## Пример 2. Тест и практические задания

```text
Create a practice quiz on "Prompt Engineering Fundamentals".
Requirements:
1. 5 multiple-choice questions and 2 short-answer questions.
2. Include an answer key after each question.
3. Keep difficulty at beginner level and stay strictly within the provided topic.
```

## Пример 3. Шаблон курса (`pro/variable`)

```text
Create a {{duration}} training plan on {{topic}}.
Audience: {{audience}}
Difficulty: {{level}}

Include: Objectives, Modules, Timing, Interactive Exercise, and Take-home Assignment.
```

## Пример 4. Постоянная роль преподавателя (`basic/system`)

```text
You are a practical workplace trainer. Explain concepts step by step using concrete examples first, and avoid unnecessary academic jargon.
```

## См. также

- [Инструкция пользователя Workspace](../basic/user-optimization.md)
- [Переменное рабочее пространство](../advanced/variables.md)
- [Тестирование и оценка](../user/testing-evaluation.md)
