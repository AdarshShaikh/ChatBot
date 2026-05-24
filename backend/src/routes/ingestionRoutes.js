import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { redactPii } from '../utils/piiRedactor.js';
import { isDatabaseUnavailable, localStore } from '../services/localStore.js';

const router = Router();

const logSchema = z.object({
  requestId: z.string().uuid(),
  sessionId: z.string().nullable().optional(),
  conversationId: z.string().uuid().nullable().optional(),
  provider: z.string().min(1),
  model: z.string().min(1),
  promptPreview: z.string().nullable().optional(),
  responsePreview: z.string().nullable().optional(),
  inputTokens: z.number().int().nullable().optional(),
  outputTokens: z.number().int().nullable().optional(),
  totalTokens: z.number().int().nullable().optional(),
  latencyMs: z.number().int().nonnegative(),
  status: z.enum(['success', 'error', 'cancelled']),
  errorMessage: z.string().nullable().optional(),
  httpStatusCode: z.number().int().nullable().optional(),
  startedAt: z.string().datetime(),
  completedAt: z.string().datetime().nullable().optional()
});

router.post('/', asyncHandler(async (req, res) => {
  const parsed = logSchema.safeParse(req.body);
  if (!parsed.success) throw new HttpError(400, 'Invalid log payload', parsed.error.flatten());

  const data = parsed.data;
  try {
    const provider = await prisma.provider.upsert({
      where: { name: data.provider },
      update: { enabled: true },
      create: { name: data.provider }
    });

    const log = await prisma.inferenceLog.upsert({
      where: { requestId: data.requestId },
      update: {
        responsePreview: redactPii(data.responsePreview),
        status: data.status,
        errorMessage: redactPii(data.errorMessage),
        completedAt: data.completedAt ? new Date(data.completedAt) : null
      },
      create: {
        requestId: data.requestId,
        sessionId: data.sessionId,
        conversationId: data.conversationId,
        providerId: provider.id,
        provider: data.provider,
        model: data.model,
        promptPreview: redactPii(data.promptPreview),
        responsePreview: redactPii(data.responsePreview),
        inputTokens: data.inputTokens,
        outputTokens: data.outputTokens,
        totalTokens: data.totalTokens,
        latencyMs: data.latencyMs,
        status: data.status,
        errorMessage: redactPii(data.errorMessage),
        httpStatusCode: data.httpStatusCode,
        startedAt: new Date(data.startedAt),
        completedAt: data.completedAt ? new Date(data.completedAt) : null
      }
    });

    res.status(202).json({ status: 'accepted', logId: log.id, storage: 'postgres' });
  } catch (error) {
    if (!isDatabaseUnavailable(error)) throw error;
    const provider = await localStore.upsertProvider(data.provider);
    const log = await localStore.upsertInferenceLog({
      ...data,
      providerId: provider.id,
      promptPreview: redactPii(data.promptPreview),
      responsePreview: redactPii(data.responsePreview),
      errorMessage: redactPii(data.errorMessage),
      startedAt: data.startedAt,
      completedAt: data.completedAt ?? null
    });
    res.status(202).json({ status: 'accepted', logId: log.id, storage: 'local-file' });
  }
}));

export default router;
