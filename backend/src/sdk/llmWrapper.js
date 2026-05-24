import crypto from 'node:crypto';
import { enqueueInferenceLog } from './retryQueue.js';
import { preview, structuredLog } from './logger.js';

const usageFromResponse = (usage = {}) => ({
  inputTokens: usage.prompt_tokens ?? usage.input_tokens ?? null,
  outputTokens: usage.completion_tokens ?? usage.output_tokens ?? null,
  totalTokens: usage.total_tokens ?? null
});

export const withInferenceLogging = async ({
  sessionId,
  conversationId,
  provider,
  model,
  messages,
  run
}) => {
  const requestId = crypto.randomUUID();
  const startedAt = new Date();
  const started = Date.now();

  try {
    const result = await run({ requestId });
    const completedAt = new Date();
    const payload = {
      requestId,
      sessionId,
      conversationId,
      provider,
      model,
      promptPreview: preview(messages),
      responsePreview: preview(result.text),
      ...usageFromResponse(result.usage),
      latencyMs: Date.now() - started,
      status: result.cancelled ? 'cancelled' : 'success',
      httpStatusCode: result.httpStatusCode ?? 200,
      startedAt: startedAt.toISOString(),
      completedAt: completedAt.toISOString()
    };

    structuredLog(payload);
    enqueueInferenceLog(payload).catch((error) => {
      console.error(JSON.stringify({ type: 'enqueue_failed', requestId, message: error.message }));
    });

    return { ...result, requestId, latency: payload.latencyMs };
  } catch (error) {
    const completedAt = new Date();
    const payload = {
      requestId,
      sessionId,
      conversationId,
      provider,
      model,
      promptPreview: preview(messages),
      responsePreview: '',
      latencyMs: Date.now() - started,
      status: error.name === 'AbortError' ? 'cancelled' : 'error',
      errorMessage: error.message,
      httpStatusCode: error.status ?? error.statusCode ?? 500,
      startedAt: startedAt.toISOString(),
      completedAt: completedAt.toISOString()
    };

    structuredLog(payload);
    enqueueInferenceLog(payload).catch(() => {});
    throw error;
  }
};
