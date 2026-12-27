import { createAnalysisTemplate } from '../../builders'

export const template = createAnalysisTemplate(
  {
    id: 'evaluation-video-create-prompt-only',
    name: 'Оценка видеопромпта',
    description: 'Оценивает ясность и выполнимость видеопромпта.',
    language: 'en',
    tags: ['evaluation', 'prompt-only', 'video'],
  },
  {
    subjectLabel: 'video generation prompt',
    roleName: 'Video director evaluating framing, action timing, camera motion and visual continuity',
  },
)
