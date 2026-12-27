import { describe, it, expect } from 'vitest'
import { setupServer } from 'msw/node'
import { createLLMMockService } from '../../utils/llm-mock-service'

describe('LLM Mock Service (MSW)', () => {
  const shouldMockLLM =
    process.env.VCR_MODE !== 'off' &&
    process.env.ENABLE_REAL_LLM !== 'true' &&
    process.env.RUN_REAL_API !== '1'

  it.runIf(shouldMockLLM)('should intercept OpenAI chat completions and return mock JSON', async () => {
    // Own the mock for this contract; it must never depend on an external VCR
    // recording, provider configuration, or another suite's interceptor lease.
    const server = setupServer(...createLLMMockService({ useVCR: false, baseDelay: 0 }).getHandlers())
    server.listen({ onUnhandledRequest: 'error' })
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'gpt-4',
          messages: [{ role: 'user', content: 'hello' }],
          stream: false,
        }),
      })

      expect(response.ok).toBe(true)
      const data = await response.json()
      expect(data).toHaveProperty('choices')
      expect(data.choices[0].message.content).toContain('[Mock Response]')
    } finally {
      server.close()
    }
  })
})
