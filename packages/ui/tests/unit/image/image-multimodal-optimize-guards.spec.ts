import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const readSource = (relativePath: string) =>
  readFileSync(resolve(process.cwd(), relativePath), 'utf8')

describe('image multimodal optimize guards', () => {
  it('single-image workspace streams optimize requests with the current image attached', () => {
    const source = readSource('src/components/image-mode/ImageImage2ImageWorkspace.vue')

    const stream = readSource('src/composables/image/useStreamedImagePromptOptimization.ts')

    // Check both sides of the extracted dispatch boundary; the companion
    // composable regression exercises the actual request passed to the service.
    expect(source).toMatch(/useStreamedImagePromptOptimization\(\{/)
    expect(source).toMatch(/service:\s*\(\)\s*=>\s*promptService\.value/)
    expect(source).toMatch(/request:\s*\(\)\s*=>\s*buildSingleImageOptimizationRequest\(\{/)
    expect(source).toMatch(/targetPrompt:\s*originalPrompt\.value/)
    expect(source).toMatch(/templateId:\s*selectedTemplate\.value!\.id/)
    expect(source).toMatch(/modelKey:\s*selectedTextModelKey\.value/)
    expect(source).toMatch(/b64:\s*inputImageB64\.value/)
    expect(source).toMatch(/mimeType:\s*inputImageMime\.value/)
    expect(source).toMatch(/await optimizeCompletedPrompt\(\)/)
    expect(stream).toMatch(/optimizePromptStream\(options\.request\(\),/)
    expect(stream).toMatch(/inputImages:\s*\[\{\s*b64:\s*input\.b64,\s*mimeType:\s*input\.mimeType/)
  })

  it('multi-image workspace uses streaming optimize with ordered input images', () => {
    const source = readSource('src/components/image-mode/ImageMultiImageWorkspace.vue')

    expect(source).toMatch(/promptService(?:\.value)?\.optimizePromptStream\(/)
    expect(source).toMatch(/inputImages:\s*preparedPayloads/)
  })
})
