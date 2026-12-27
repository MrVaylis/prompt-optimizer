import { translateCompareLabel, type CompareUiTranslator } from './compare-ui'

// Legacy core evaluation guidance may arrive in either of its compiled
// languages. Translate the known deterministic UI messages by i18n key while
// leaving model-supplied text untouched.
const knownRewriteReasons = [
  [
    'notCompare',
    'This is not a compare evaluation, so the rewrite flow should apply the evaluation evidence normally.',
    '当前不是对比评估结果，应按评估证据正常执行改写。',
  ],
  [
    'missingSnapshot',
    'No workspace prompt snapshot is available, so the rewrite flow cannot safely short-circuit.',
    '缺少当前工作区提示词快照，无法安全短路为 no-op。',
  ],
  [
    'stop',
    'Compare already recommends stopping, so the safest action is to keep the current workspace prompt unchanged.',
    '对比评估已经建议停止优化，最保守的动作就是保持当前工作区提示词不变。',
  ],
  [
    'flat',
    'Target vs baseline is flat and the reference gap is already closed, so a rewrite is more likely to create noise than value.',
    '当前版本相对 baseline 为 flat，且与 reference 的差距已经闭合，再改写更可能引入噪音而不是带来真实收益。',
  ],
  [
    'awaitEvidence',
    'Keep the current prompt unchanged unless later evidence shows a real generalization issue.',
    '即使存在一定过拟合担忧，也应先保持当前 prompt 不变，等待后续更强证据再改。',
  ],
  [
    'nearDone',
    'Most of the useful gain is already present, so only minimal, contract-preserving edits are justified.',
    '当前主要收益已经基本到位，只适合做最小、保守、保持 contract 的微调。',
  ],
  [
    'minorGeneralization',
    'If you touch the prompt at all, focus on small generalization-oriented wording repairs rather than a broad rewrite.',
    '如果还要改，只能做轻量泛化修补，不能再做大幅重写。',
  ],
  [
    'headroom',
    'There is still meaningful improvement headroom or unresolved risk, so a substantive rewrite remains justified.',
    '当前仍存在明确改进空间或未解决风险，继续做实质性改写仍然有必要。',
  ],
  [
    'regression',
    'Regression against the baseline must be repaired before pursuing cosmetic gains.',
    '需要先修复相对 baseline 的回退，再谈其他表层优化。',
  ],
  [
    'unsupported',
    'The current prompt change is not supported on the reference side, so the rewrite should actively repair unsupported drift.',
    '当前改动在 reference 侧不被支持，改写时应主动修复这种不被支持的漂移。',
  ],
  [
    'instability',
    'Replica evidence shows instability, so the rewrite should target decision stability rather than superficial formatting.',
    'replica 证据显示当前行为不稳定，改写时应优先修复决策稳定性，而不是只修表面格式。',
  ],
] as const

const keysByReason = new Map<string, string>(
  knownRewriteReasons.flatMap(
    ([key, en, zh]) =>
      [
        [en, key],
        [zh, key],
      ] as const,
  ),
)

export function localizeRewriteReason(t: CompareUiTranslator, reason: string): string {
  const key = keysByReason.get(reason.trim())
  return key ? translateCompareLabel(t, 'evaluation.compareSummary.rewriteReasons.' + key) : reason
}
