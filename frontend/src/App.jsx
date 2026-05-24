import { useCallback, useEffect, useRef, useState } from 'react';
import { api, streamChat } from './api/client.js';
import { useSessionId } from './hooks/useSessionId.js';
import Sidebar from './components/Sidebar.jsx';
import ChatWindow from './components/ChatWindow.jsx';
import Dashboard from './components/Dashboard.jsx';

const newMessage = (role, content, extra = {}) => ({
  id: crypto.randomUUID(),
  role,
  content,
  ...extra
});

export default function App() {
  const sessionId = useSessionId();
  const [conversations, setConversations] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [lastPrompt, setLastPrompt] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState('');
  const [metrics, setMetrics] = useState(null);
  const abortRef = useRef(null);

  const refreshConversations = useCallback(async () => {
    const { data } = await api.get('/api/conversations');
    setConversations(data.conversations);
  }, []);

  const refreshMetrics = useCallback(async () => {
    const { data } = await api.get('/api/dashboard/metrics?windowMinutes=60');
    setMetrics(data);
  }, []);

  useEffect(() => {
    refreshConversations().catch(() => {});
    refreshMetrics().catch(() => {});
    const interval = setInterval(() => refreshMetrics().catch(() => {}), 15000);
    return () => clearInterval(interval);
  }, [refreshConversations, refreshMetrics]);

  const selectConversation = async (id) => {
    setError('');
    const { data } = await api.get(`/api/conversations/${id}`);
    setConversationId(id);
    setMessages(data.conversation.messages.map((message) => ({
      id: message.id,
      role: message.role,
      content: message.content
    })));
  };

  const startNew = () => {
    setConversationId(null);
    setMessages([]);
    setInput('');
    setError('');
  };

  const sendPrompt = async (prompt) => {
    if (!prompt.trim() || isStreaming) return;

    setError('');
    setLastPrompt(prompt);
    setInput('');
    setIsStreaming(true);

    const assistantId = crypto.randomUUID();
    setMessages((current) => [
      ...current,
      newMessage('user', prompt),
      { id: assistantId, role: 'assistant', content: '', pending: true }
    ]);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await streamChat({
        payload: { conversationId, sessionId, message: prompt },
        signal: controller.signal,
        onToken: (token) => {
          setMessages((current) => current.map((message) => (
            message.id === assistantId
              ? { ...message, content: message.content + token }
              : message
          )));
        },
        onDone: (data) => {
          setConversationId(data.conversationId);
          if (data.partial) return;
          setMessages((current) => current.map((message) => (
            message.id === assistantId ? { ...message, pending: false } : message
          )));
        },
        onError: (payload) => {
          throw new Error(payload.message ?? 'Streaming failed');
        }
      });

      await Promise.all([refreshConversations(), refreshMetrics()]);
    } catch (streamError) {
      if (streamError.name !== 'AbortError') {
        setError(streamError.message);
      }
      setMessages((current) => current.map((message) => (
        message.id === assistantId ? { ...message, pending: false } : message
      )));
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    sendPrompt(input);
  };

  const cancel = async () => {
    abortRef.current?.abort();
    if (conversationId) {
      await api.post(`/api/conversations/${conversationId}/cancel`).catch(() => {});
    }
    setIsStreaming(false);
  };

  return (
    <main className="flex h-full flex-col md:flex-row">
      <div className="h-64 md:h-full">
        <Sidebar
          conversations={conversations}
          activeId={conversationId}
          onSelect={selectConversation}
          onNew={startNew}
          onRefresh={refreshConversations}
        />
      </div>
      <div className="flex min-h-0 flex-1 flex-col">
        <ChatWindow
          messages={messages}
          input={input}
          setInput={setInput}
          isStreaming={isStreaming}
          error={error}
          onSend={handleSubmit}
          onCancel={cancel}
          onRetry={() => sendPrompt(lastPrompt)}
        />
        <Dashboard metrics={metrics} />
      </div>
    </main>
  );
}
