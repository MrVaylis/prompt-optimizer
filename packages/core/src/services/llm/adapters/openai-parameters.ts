export function normalizeResponsesParams(
  paramOverrides: Record<string, unknown> | undefined,
): Record<string, unknown> {
  const {
    timeout: _timeout,
    model: _paramModel,
    messages: _paramMessages,
    input: _paramInput,
    stream: _paramStream,
    max_tokens,
    max_completion_tokens,
    presence_penalty: _presencePenalty,
    frequency_penalty: _frequencyPenalty,
    n: _n,
    seed: _seed,
    logprobs,
    reasoning_effort,
    responseMimeType: _responseMimeType,
    ...restParams
  } = (paramOverrides || {}) as Record<string, unknown>

  const normalizedParams: Record<string, unknown> = { ...restParams }
  const normalizedMaxOutputTokens = max_completion_tokens ?? max_tokens ?? normalizedParams.max_output_tokens

  if (normalizedMaxOutputTokens !== undefined) {
    normalizedParams.max_output_tokens = normalizedMaxOutputTokens
  }

  if (logprobs === true && normalizedParams.include === undefined) {
    normalizedParams.include = ['message.output_text.logprobs']
  }

  if (reasoning_effort !== undefined) {
    const existingReasoning = normalizedParams.reasoning
    normalizedParams.reasoning = {
      ...(existingReasoning && typeof existingReasoning === 'object' ? existingReasoning : {}),
      effort: reasoning_effort,
    }
  }

  return normalizedParams
}
