import { env } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

const estimateTokens = (text) => Math.ceil(String(text ?? '').length / 4);

const mapMessages = (messages) => messages.map((message) => ({
  role: message.role,
  content: message.content
}));

const ollamaFetch = async (body, signal) => {
  const response = await fetch(`${env.ollamaBaseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal
  });

  if (!response.ok) {
    throw new HttpError(
      response.status,
      `Ollama request failed. Is Ollama running at ${env.ollamaBaseUrl} with model ${env.ollamaModel}?`
    );
  }

  return response;
};

export const ollamaProvider = {
  name: 'ollama',
  model: env.ollamaModel,

  async complete({ messages, signal }) {
    const response = await ollamaFetch({
      model: env.ollamaModel,
      messages: mapMessages(messages),
      stream: false
    }, signal);

    const data = await response.json();
    const text = data.message?.content ?? '';

    return {
      text,
      usage: {
        prompt_tokens: data.prompt_eval_count ?? estimateTokens(messages.map((message) => message.content).join(' ')),
        completion_tokens: data.eval_count ?? estimateTokens(text),
        total_tokens: (data.prompt_eval_count ?? 0) + (data.eval_count ?? 0) || estimateTokens(`${messages.map((message) => message.content).join(' ')} ${text}`)
      },
      httpStatusCode: 200
    };
  },

  async stream({ messages, signal, onToken }) {
    const response = await ollamaFetch({
      model: env.ollamaModel,
      messages: mapMessages(messages),
      stream: true
    }, signal);

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let text = '';
    let finalChunk = null;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        if (!line.trim()) continue;
        const chunk = JSON.parse(line);
        finalChunk = chunk;
        const token = chunk.message?.content ?? '';
        if (token) {
          text += token;
          onToken(token);
        }
      }
    }

    return {
      text,
      usage: {
        prompt_tokens: finalChunk?.prompt_eval_count ?? estimateTokens(messages.map((message) => message.content).join(' ')),
        completion_tokens: finalChunk?.eval_count ?? estimateTokens(text),
        total_tokens: (finalChunk?.prompt_eval_count ?? 0) + (finalChunk?.eval_count ?? 0) || estimateTokens(`${messages.map((message) => message.content).join(' ')} ${text}`)
      },
      httpStatusCode: 200
    };
  }
};
