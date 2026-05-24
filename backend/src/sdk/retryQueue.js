import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';
import { env } from '../config/env.js';
import { postInferenceLog } from './ingestionClient.js';

const memoryQueue = [];
let memoryWorkerStarted = false;
let bullQueue;
let bullWorker;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const sendWithRetry = async (payload, attempts = 4) => {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await postInferenceLog(payload);
    } catch (error) {
      lastError = error;
      await sleep(Math.min(500 * 2 ** attempt, 5000));
    }
  }
  throw lastError;
};

const startMemoryWorker = () => {
  if (memoryWorkerStarted) return;
  memoryWorkerStarted = true;

  setInterval(async () => {
    const item = memoryQueue.shift();
    if (!item) return;

    try {
      await sendWithRetry(item.payload);
    } catch (error) {
      console.error(JSON.stringify({
        type: 'ingestion_delivery_failed',
        requestId: item.payload.requestId,
        message: error.message
      }));
    }
  }, 250);
};

const ensureBullQueue = () => {
  if (bullQueue || env.logSenderMode !== 'redis' || !env.redisUrl) return bullQueue;

  const connection = new IORedis(env.redisUrl, { maxRetriesPerRequest: null });
  bullQueue = new Queue('inference-log-ingestion', { connection });
  bullWorker = new Worker(
    'inference-log-ingestion',
    async (job) => postInferenceLog(job.data),
    { connection, concurrency: 5 }
  );

  bullWorker.on('failed', (job, error) => {
    console.error(JSON.stringify({
      type: 'bullmq_ingestion_failed',
      requestId: job?.data?.requestId,
      message: error.message
    }));
  });

  return bullQueue;
};

export const enqueueInferenceLog = async (payload) => {
  const queue = ensureBullQueue();
  if (queue) {
    await queue.add('send-log', payload, {
      attempts: 5,
      backoff: { type: 'exponential', delay: 1000 },
      removeOnComplete: 1000,
      removeOnFail: 5000
    });
    return;
  }

  startMemoryWorker();
  memoryQueue.push({ payload });
};
