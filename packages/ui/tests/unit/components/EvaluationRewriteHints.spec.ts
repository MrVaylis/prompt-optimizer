import { expect, it } from 'vitest'
import { localizeRewriteReason } from '../../../src/components/evaluation/rewrite-hints'
import {
  buildEvaluationRewriteGuidance,
  type RewriteLanguage,
} from '../../../../core/src/services/template/default-templates/evaluation-rewrite/runtime-copy'
import type { CompareInsights, CompareStopSignals, EvaluationType } from '@prompt-optimizer/core'

it('localizes every deterministic rewrite reason in either core language through the UI dictionary', () => {
  const cases: {
    type: EvaluationType
    workspacePrompt?: string
    stopSignals?: CompareStopSignals
    compareInsights?: CompareInsights
  }[] = [
    { type: 'prompt-only' },
    { type: 'compare' },
    { type: 'compare', workspacePrompt: 'Prompt', stopSignals: { stopRecommendation: 'stop' } },
    {
      type: 'compare',
      workspacePrompt: 'Prompt',
      stopSignals: { targetVsBaseline: 'flat', targetVsReferenceGap: 'none', overfitRisk: 'medium' },
    },
    {
      type: 'compare',
      workspacePrompt: 'Prompt',
      stopSignals: {
        targetVsBaseline: 'improved',
        targetVsReferenceGap: 'none',
        improvementHeadroom: 'low',
        overfitRisk: 'medium',
      },
    },
    {
      type: 'compare',
      workspacePrompt: 'Prompt',
      stopSignals: { improvementHeadroom: 'high' },
      compareInsights: {
        conflictSignals: [
          'regressionOutweighsCosmeticGains',
          'improvementNotSupportedOnReference',
          'improvementUnstableAcrossReplicas',
        ],
      },
    },
  ]
  const outputs = new Map<string, string[]>()
  for (const language of ['zh', 'en'] as RewriteLanguage[]) {
    const reasons = cases.flatMap((params) => buildEvaluationRewriteGuidance({ ...params, language }).reasons)
    const localized = reasons.map((reason) => localizeRewriteReason((key) => key, reason))
    expect(localized).toHaveLength(11)
    for (const line of localized) {
      expect(line).toMatch(/[А-Яа-яЁё]/u)
      expect(line).not.toMatch(/[\u3400-\u9fff]/u)
    }
    outputs.set(language, localized)
  }
  expect(outputs.get('zh')).toEqual(outputs.get('en'))
  expect(outputs.get('zh')?.[0]).toContain('Это не сравнительная оценка')
  const explicit = localizeRewriteReason(
    (key) => '本地化:' + key,
    '当前不是对比评估结果，应按评估证据正常执行改写。',
  )
  expect(explicit).toBe('本地化:evaluation.compareSummary.rewriteReasons.notCompare')
  expect(localizeRewriteReason((key) => key, 'Provider-provided explanation.')).toBe(
    'Provider-provided explanation.',
  )
})
