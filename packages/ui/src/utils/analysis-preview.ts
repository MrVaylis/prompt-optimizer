/** Display-only redaction of common credentials typed into the target prompt.
 * Callers pass only user-editable text, never an API envelope or provider trace. */
export function analysisPreview(value: string): string {
  return value
    .replace(/-----BEGIN ([A-Z ]*PRIVATE KEY)-----[\s\S]*?-----END \1-----/g, '[…]')
    .replace(/(https?:\/\/)[^\s/@:]+:[^\s/@]+@/gi, '$1[…]@')
    .replace(/\bBearer\s+[\w.\-+/=]{5,}/gi, 'Bearer […]')
    .replace(
      /\b(?:sk-(?:proj-|svcacct-)?[\w-]{12,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g,
      '[…]',
    )
    .replace(
      /((?:["']?(?:api[_-]?key|access[_-]?token|refresh[_-]?token|client[_-]?secret|password)["']?)\s*[:=]\s*)(?:"[^"\r\n]*"|'[^'\r\n]*'|[^\s,;}\]]+)/gi,
      '$1[…]',
    )
}
