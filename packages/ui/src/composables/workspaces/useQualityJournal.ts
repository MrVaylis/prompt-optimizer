import { computed, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { hashText } from '@prompt-optimizer/core'
import type { QualityReviewProgress } from '../prompt/professionalQualityReview'
import type { useBasicUserSession } from '../../stores/session/useBasicUserSession'
export function useQualityJournal(
  session: ReturnType<typeof useBasicUserSession>,
  original: Readonly<Ref<string>>,
  optimizationReview: { qualityProgress: Ref<QualityReviewProgress | null>; busy: Readonly<Ref<boolean>> },
  optimizationReviewMessage: Readonly<Ref<string>>,
) {
  const { t } = useI18n()
  const visibleReview = computed(
    () =>
      optimizationReview.qualityProgress.value ||
      (!optimizationReview.busy.value &&
      session.qualityJournal &&
      session.qualityJournal.chain === session.chainId &&
      session.qualityJournal.origin === hashText(original.value)
        ? session.qualityJournal.progress
        : null),
  )
  const visibleReviewMessage = computed(() => {
    const p = visibleReview.value
    return p && !optimizationReview.qualityProgress.value
      ? t('qualityReview.status.' + p.status, {
          score: p.bestScore ?? p.score ?? '—',
          evaluations: p.evaluations,
          max: p.maxEvaluations,
          applied: p.applied,
        })
      : optimizationReviewMessage.value
  })
  watch(
    optimizationReview.qualityProgress,
    (progress) => {
      if (!progress?.steps?.length) return
      if (progress.status === 'cancelled' && session.qualityJournal?.origin !== hashText(original.value))
        return
      session.qualityJournal = { origin: hashText(original.value), chain: session.chainId, progress }
      void session.saveSession()
    },
    { flush: 'sync' },
  )
  return { visibleReview, visibleReviewMessage }
}
