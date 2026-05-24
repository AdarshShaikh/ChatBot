import OpenAI from 'openai';
import { env } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

const client = env.openaiApiKey ? new OpenAI({ apiKey: env.openaiApiKey }) : null;

const ensureClient = () => {
  if (!client) {
    if (env.mockLlmEnabled || env.nodeEnv !== 'production') return null;
    throw new HttpError(500, 'OPENAI_API_KEY is required to call OpenAI');
  }
  return client;
};

const demoResponse = (messages) => {
  const latest = [...messages].reverse().find((message) => message.role === 'user')?.content ?? '';
  const text = [
    'Demo response: OpenAI is not configured yet, so the app is using its local development fallback.',
    '',
    `You said: "${latest}"`,
    '',
    'Add OPENAI_API_KEY in backend/.env and restart the backend to switch this same flow to GPT-4.1.'
  ].join('\n');

  return {
    text,
    usage: {
      prompt_tokens: Math.ceil(messages.map((message) => message.content).join(' ').length / 4),
      completion_tokens: Math.ceil(text.length / 4),
      total_tokens: Math.ceil((messages.map((message) => message.content).join(' ') + text).length / 4)
    },
    httpStatusCode: 200
  };
};

export const openaiProvider = {
  name: 'openai',
  model: env.openaiModel,

  async complete({ messages, signal }) {
    const openai = ensureClient();
    if (!openai) return demoResponse(messages);

    const response = await openai.chat.completions.create(
      {
        model: env.openaiModel,
        messages,
        temperature: 0.7
      },
      { signal }
    );

    return {
      text: response.choices[0]?.message?.content ?? '',
      usage: response.usage,
      httpStatusCode: 200
    };
  },

  async stream({ messages, signal, onToken }) {
    const openai = ensureClient();
    if (!openai) {
      const response = demoResponse(messages);
      const tokens = response.text.match(/.{1,10}/g) ?? [];
      for (const token of tokens) {
        if (signal?.aborted) {
          const error = new Error('Request cancelled');
          error.name = 'AbortError';
          throw error;
        }
        onToken(token);
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      return response;
    }

    let text = '';
    const stream = await openai.chat.completions.create(
      {
        model: env.openaiModel,
        messages,
        temperature: 0.7,
        stream: true,
        stream_options: { include_usage: true }
      },
      { signal }
    );

    let usage = null;
    for await (const chunk of stream) {
      if (chunk.usage) usage = chunk.usage;
      const token = chunk.choices[0]?.delta?.content ?? '';
      if (token) {
        text += token;
        onToken(token);
      }
    }

    return { text, usage, httpStatusCode: 200 };
  }
};
