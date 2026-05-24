import { prisma } from '../config/prisma.js';
import { isDatabaseUnavailable, localStore } from './localStore.js';

const titleFromMessage = (message) => {
  const title = message.trim().replace(/\s+/g, ' ').slice(0, 60);
  return title || 'New conversation';
};

export const getOrCreateConversation = async ({ conversationId, sessionId, firstMessage }) => {
  try {
    if (conversationId) {
      return await prisma.conversation.update({
        where: { id: conversationId },
        data: { cancelled: false, sessionId: sessionId ?? undefined }
      });
    }

    return await prisma.conversation.create({
      data: {
        title: titleFromMessage(firstMessage),
        sessionId
      }
    });
  } catch (error) {
    if (!isDatabaseUnavailable(error)) throw error;
    if (conversationId) return localStore.updateConversation(conversationId, { cancelled: false, sessionId });
    return localStore.createConversation({ title: titleFromMessage(firstMessage), sessionId });
  }
};

export const addMessage = async ({ conversationId, role, content }) => {
  const tokenCount = Math.ceil(content.length / 4);
  try {
    return await prisma.message.create({
      data: {
        conversationId,
        role,
        content,
        tokenCount
      }
    });
  } catch (error) {
    if (!isDatabaseUnavailable(error)) throw error;
    return localStore.addMessage({ conversationId, role, content, tokenCount });
  }
};

export const getConversationMessages = async (conversationId, limit = 12) => {
  let messages;
  try {
    messages = await prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'desc' },
      take: limit
    });
  } catch (error) {
    if (!isDatabaseUnavailable(error)) throw error;
    messages = await localStore.getMessages(conversationId, limit);
    return messages.map((message) => ({
      role: message.role,
      content: message.content
    }));
  }

  return messages.reverse().map((message) => ({
    role: message.role,
    content: message.content
  }));
};

export const listConversations = async () => {
  try {
    return await prisma.conversation.findMany({
      orderBy: { updatedAt: 'desc' },
      include: {
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1
        }
      }
    });
  } catch (error) {
    if (!isDatabaseUnavailable(error)) throw error;
    return localStore.listConversations();
  }
};

export const getConversation = async (id) => {
  try {
    return await prisma.conversation.findUnique({
      where: { id },
      include: {
        messages: { orderBy: { createdAt: 'asc' } }
      }
    });
  } catch (error) {
    if (!isDatabaseUnavailable(error)) throw error;
    return localStore.getConversation(id);
  }
};
