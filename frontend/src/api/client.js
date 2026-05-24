import axios from 'axios';

export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:5000';

export const api = axios.create({
  baseURL: API_URL,
  timeout: 10000
});

export const streamChat = async ({ payload, signal, onToken, onDone, onError }) => {
  const response = await fetch(`${API_URL}/api/chat/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal
  });

  if (!response.ok || !response.body) {
    throw new Error(`Streaming request failed with ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';

    for (const rawEvent of events) {
      const eventLine = rawEvent.split('\n').find((line) => line.startsWith('event:'));
      const dataLine = rawEvent.split('\n').find((line) => line.startsWith('data:'));
      if (!eventLine || !dataLine) continue;

      const event = eventLine.replace('event:', '').trim();
      const data = JSON.parse(dataLine.replace('data:', '').trim());

      if (event === 'meta') onDone({ ...data, partial: true });
      if (event === 'token') onToken(data.token);
      if (event === 'done') onDone(data);
      if (event === 'error') onError(data);
    }
  }
};
