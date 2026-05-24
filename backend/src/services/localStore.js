import crypto from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const storePath = path.resolve(process.cwd(), 'data', 'local-store.json');

const emptyStore = () => ({
  conversations: [],
  messages: [],
  providers: [],
  inferenceLogs: [],
  errorLogs: []
});

const loadStore = async () => {
  try {
    return JSON.parse(await readFile(storePath, 'utf8'));
  } catch {
    return emptyStore();
  }
};

const saveStore = async (store) => {
  await mkdir(path.dirname(storePath), { recursive: true });
  await writeFile(storePath, JSON.stringify(store, null, 2));
};

const now = () => new Date().toISOString();

export const isDatabaseUnavailable = (error) => {
  const message = String(error?.message ?? '');
  return (
    error?.code === 'P1000' ||
    error?.code === 'P1001' ||
    error?.code === 'P1010' ||
    message.includes('Authentication failed against database server') ||
    message.includes("Can't reach database server")
  );
};

export const localStore = {
  async createConversation({ title, sessionId }) {
    const store = await loadStore();
    const timestamp = now();
    const conversation = {
      id: crypto.randomUUID(),
      title,
      sessionId,
      cancelled: false,
      createdAt: timestamp,
      updatedAt: timestamp
    };
    store.conversations.push(conversation);
    await saveStore(store);
    return conversation;
  },

  async updateConversation(id, data) {
    const store = await loadStore();
    const conversation = store.conversations.find((item) => item.id === id);
    if (!conversation) throw new Error('Conversation not found');
    Object.assign(conversation, data, { updatedAt: now() });
    await saveStore(store);
    return conversation;
  },

  async addMessage({ conversationId, role, content, tokenCount }) {
    const store = await loadStore();
    const message = {
      id: crypto.randomUUID(),
      conversationId,
      role,
      content,
      tokenCount,
      createdAt: now()
    };
    store.messages.push(message);
    const conversation = store.conversations.find((item) => item.id === conversationId);
    if (conversation) conversation.updatedAt = now();
    await saveStore(store);
    return message;
  },

  async getMessages(conversationId, limit = 12) {
    const store = await loadStore();
    return store.messages
      .filter((message) => message.conversationId === conversationId)
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
      .slice(-limit);
  },

  async listConversations() {
    const store = await loadStore();
    return store.conversations
      .slice()
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .map((conversation) => ({
        ...conversation,
        messages: store.messages
          .filter((message) => message.conversationId === conversation.id)
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
          .slice(0, 1)
      }));
  },

  async getConversation(id) {
    const store = await loadStore();
    const conversation = store.conversations.find((item) => item.id === id);
    if (!conversation) return null;
    return {
      ...conversation,
      messages: store.messages
        .filter((message) => message.conversationId === id)
        .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    };
  },

  async upsertProvider(name) {
    const store = await loadStore();
    let provider = store.providers.find((item) => item.name === name);
    if (!provider) {
      const timestamp = now();
      provider = { id: crypto.randomUUID(), name, baseUrl: null, enabled: true, createdAt: timestamp, updatedAt: timestamp };
      store.providers.push(provider);
      await saveStore(store);
    }
    return provider;
  },

  async upsertInferenceLog(data) {
    const store = await loadStore();
    let log = store.inferenceLogs.find((item) => item.requestId === data.requestId);
    if (log) {
      Object.assign(log, data);
    } else {
      log = { id: crypto.randomUUID(), createdAt: now(), ...data };
      store.inferenceLogs.push(log);
    }
    await saveStore(store);
    return log;
  },

  async createErrorLog(data) {
    const store = await loadStore();
    store.errorLogs.push({ id: crypto.randomUUID(), createdAt: now(), ...data });
    await saveStore(store);
  },

  async dashboardMetrics(windowMinutes = 60) {
    const store = await loadStore();
    const since = Date.now() - windowMinutes * 60 * 1000;
    const logs = store.inferenceLogs.filter((log) => new Date(log.createdAt).getTime() >= since);
    const total = logs.length;
    const success = logs.filter((log) => log.status === 'success').length;
    const errors = logs.filter((log) => log.status === 'error').length;
    const totalLatency = logs.reduce((sum, log) => sum + (log.latencyMs ?? 0), 0);
    const tokenUsage = logs.reduce((sum, log) => ({
      input: sum.input + (log.inputTokens ?? 0),
      output: sum.output + (log.outputTokens ?? 0),
      total: sum.total + (log.totalTokens ?? 0)
    }), { input: 0, output: 0, total: 0 });

    const providerCounts = new Map();
    const buckets = new Map();
    for (const log of logs) {
      providerCounts.set(log.provider, (providerCounts.get(log.provider) ?? 0) + 1);
      const bucketDate = new Date(log.createdAt);
      bucketDate.setSeconds(0, 0);
      const key = bucketDate.toISOString();
      const bucket = buckets.get(key) ?? { time: key, requests: 0, errors: 0, avgLatency: 0, tokens: 0 };
      bucket.requests += 1;
      bucket.errors += log.status === 'error' ? 1 : 0;
      bucket.avgLatency += log.latencyMs ?? 0;
      bucket.tokens += log.totalTokens ?? 0;
      buckets.set(key, bucket);
    }

    return {
      totalRequests: total,
      successRate: total ? success / total : 0,
      errorRate: total ? errors / total : 0,
      averageLatency: total ? Math.round(totalLatency / total) : 0,
      throughputPerMinute: total / Math.max(1, windowMinutes),
      tokenUsage,
      providerUsage: Array.from(providerCounts.entries()).map(([provider, count]) => ({ provider, count })),
      timeline: Array.from(buckets.values()).map((bucket) => ({
        ...bucket,
        avgLatency: Math.round(bucket.avgLatency / bucket.requests)
      }))
    };
  }
};
