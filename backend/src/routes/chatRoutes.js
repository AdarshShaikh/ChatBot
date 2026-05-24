import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { runChatCompletion, streamChatCompletion } from '../services/chatService.js';

const router = Router();

const chatSchema = z.object({
  conversationId: z.string().uuid().nullable().optional(),
  sessionId: z.string().optional(),
  provider: z.enum(['openai', 'ollama', 'claude', 'gemini']).optional(),
  message: z.string().min(1).max(12000)
});

router.post('/', asyncHandler(async (req, res) => {
  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) throw new HttpError(400, 'Invalid chat payload', parsed.error.flatten());

  const result = await runChatCompletion(parsed.data);
  res.json(result);
}));

router.post('/stream', asyncHandler(async (req, res) => {
  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) throw new HttpError(400, 'Invalid chat payload', parsed.error.flatten());

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  });

  const sendEvent = (event, data) => {
    if (res.writableEnded || res.destroyed) return;
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  const clientController = new AbortController();
  req.on('close', () => clientController.abort());

  try {
    const result = await streamChatCompletion({
      ...parsed.data,
      signal: clientController.signal,
      onConversation: (id) => sendEvent('meta', { conversationId: id }),
      onToken: (token) => sendEvent('token', { token })
    });

    sendEvent('done', result);
  } catch (error) {
    sendEvent('error', { message: error.message, statusCode: error.statusCode ?? 500 });
  } finally {
    if (!res.writableEnded && !res.destroyed) res.end();
  }
}));

export default router;
