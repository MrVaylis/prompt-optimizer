/** Localize known rubric names without modifying model responses, custom
 * dimensions, numerical scores, or the stored evaluation record. */
export function evaluationDimensionLabel(
  dimension: { key: string; label: string },
  translate: (key: string) => string,
  hasTranslation?: (key: string) => boolean,
): string {
  const key = 'evaluation.dimension.' + dimension.key
  return hasTranslation?.(key) ? translate(key) : dimension.label
}
