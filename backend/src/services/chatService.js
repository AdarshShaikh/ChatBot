import { withInferenceLogging } from '../sdk/llmWrapper.js';
import { getProvider } from '../providers/index.js';
import {
  addMessage,
  getConversationMessages,
  getOrCreateConversation
} from './conversationService.js';

const activeControllers = new Map();

const systemPrompt = {
  role: 'system',
  content: 'You are a helpful assistant. Keep answers practical, concise, and grounded in the current conversation.'
};

export const cancelConversation = async (conversationId) => {
  const controller = activeControllers.get(conversationId);
  if (controller) {
    controller.abort();
    activeControllers.delete(conversationId);
    return true;
  }
  return false;
};

export const runChatCompletion = async ({ conversationId, sessionId, message, providerName }) => {
  const provider = getProvider(providerName);
  const conversation = await getOrCreateConversation({ conversationId, sessionId, firstMessage: message });
  await addMessage({ conversationId: conversation.id, role: 'user', content: message });

  const memory = await getConversationMessages(conversation.id);
  const messages = [systemPrompt, ...memory];
  const controller = new AbortController();
  activeControllers.set(conversation.id, controller);

  try {
    const result = await withInferenceLogging({
      sessionId,
      conversationId: conversation.id,
      provider: provider.name,
      model: provider.model,
      messages,
      run: () => provider.complete({ messages, signal: controller.signal })
    });

    await addMessage({ conversationId: conversation.id, role: 'assistant', content: result.text });
    return {
      conversationId: conversation.id,
      response: result.text,
      usage: result.usage ?? {},
      latency: result.latency,
      requestId: result.requestId
    };
  } finally {
    activeControllers.delete(conversation.id);
  }
};

export const streamChatCompletion = async ({
  conversationId,
  sessionId,
  message,
  providerName,
  onConversation,
  onToken,
  signal
}) => {
  const provider = getProvider(providerName);
  const conversation = await getOrCreateConversation({ conversationId, sessionId, firstMessage: message });
  onConversation?.(conversation.id);
  await addMessage({ conversationId: conversation.id, role: 'user', content: message });

  const memory = await getConversationMessages(conversation.id);
  const messages = [systemPrompt, ...memory];
  const controller = new AbortController();
  signal?.addEventListener('abort', () => controller.abort(), { once: true });
  activeControllers.set(conversation.id, controller);

  try {
    const result = await withInferenceLogging({
      sessionId,
      conversationId: conversation.id,
      provider: provider.name,
      model: provider.model,
      messages,
      run: () => provider.stream({ messages, signal: controller.signal, onToken })
    });

    await addMessage({ conversationId: conversation.id, role: 'assistant', content: result.text });
    return {
      conversationId: conversation.id,
      response: result.text,
      usage: result.usage ?? {},
      latency: result.latency,
      requestId: result.requestId
    };
  } finally {
    activeControllers.delete(conversation.id);
  }
};
