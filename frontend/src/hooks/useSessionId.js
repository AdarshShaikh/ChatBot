import { useMemo } from 'react';

export const useSessionId = () => useMemo(() => {
  const existing = localStorage.getItem('llm-session-id');
  if (existing) return existing;
  const id = crypto.randomUUID();
  localStorage.setItem('llm-session-id', id);
  return id;
}, []);
