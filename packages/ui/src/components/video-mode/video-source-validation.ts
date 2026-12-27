const VIDEO_FILE_EXTENSION_RE = /\.(?:mp4|webm|mov|m4v|mkv|avi|mpeg|mpg|ogv|3gp|flv|ts|wmv)$/i

export function isVideoFile(candidate: File): boolean {
  if (candidate.type && candidate.type !== 'application/octet-stream') {
    return candidate.type.startsWith('video/')
  }
  return VIDEO_FILE_EXTENSION_RE.test(candidate.name)
}

export function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}
