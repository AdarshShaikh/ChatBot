import { Router } from 'express';
import { prisma } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { isDatabaseUnavailable, localStore } from '../services/localStore.js';

const router = Router();

const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60 * 1000);

router.get('/metrics', asyncHandler(async (req, res) => {
  const windowMinutes = Number(req.query.windowMinutes ?? 60);
  const since = minutesAgo(windowMinutes);

  let total;
  let success;
  let errors;
  let aggregates;
  let providerUsage;
  let logs;

  try {
    [total, success, errors, aggregates, providerUsage, logs] = await Promise.all([
      prisma.inferenceLog.count({ where: { createdAt: { gte: since } } }),
      prisma.inferenceLog.count({ where: { createdAt: { gte: since }, status: 'success' } }),
      prisma.inferenceLog.count({ where: { createdAt: { gte: since }, status: 'error' } }),
      prisma.inferenceLog.aggregate({
        where: { createdAt: { gte: since } },
        _avg: { latencyMs: true },
        _sum: { inputTokens: true, outputTokens: true, totalTokens: true }
      }),
      prisma.inferenceLog.groupBy({
        by: ['provider'],
        where: { createdAt: { gte: since } },
        _count: { provider: true }
      }),
      prisma.inferenceLog.findMany({
        where: { createdAt: { gte: since } },
        orderBy: { createdAt: 'asc' },
        select: { createdAt: true, latencyMs: true, status: true, totalTokens: true }
      })
    ]);
  } catch (error) {
    if (!isDatabaseUnavailable(error)) throw error;
    res.json(await localStore.dashboardMetrics(windowMinutes));
    return;
  }

  const buckets = new Map();
  for (const log of logs) {
    const bucket = new Date(log.createdAt);
    bucket.setSeconds(0, 0);
    const key = bucket.toISOString();
    const current = buckets.get(key) ?? { time: key, requests: 0, errors: 0, avgLatency: 0, tokens: 0 };
    current.requests += 1;
    current.errors += log.status === 'error' ? 1 : 0;
    current.avgLatency += log.latencyMs;
    current.tokens += log.totalTokens ?? 0;
    buckets.set(key, current);
  }

  const timeline = Array.from(buckets.values()).map((bucket) => ({
    ...bucket,
    avgLatency: Math.round(bucket.avgLatency / bucket.requests)
  }));

  res.json({
    totalRequests: total,
    successRate: total ? success / total : 0,
    errorRate: total ? errors / total : 0,
    averageLatency: Math.round(aggregates._avg.latencyMs ?? 0),
    throughputPerMinute: total / Math.max(1, windowMinutes),
    tokenUsage: {
      input: aggregates._sum.inputTokens ?? 0,
      output: aggregates._sum.outputTokens ?? 0,
      total: aggregates._sum.totalTokens ?? 0
    },
    providerUsage: providerUsage.map((item) => ({ provider: item.provider, count: item._count.provider })),
    timeline
  });
}));

export default router;
