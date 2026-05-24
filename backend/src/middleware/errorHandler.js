import { prisma } from '../config/prisma.js';
import { isDatabaseUnavailable, localStore } from '../services/localStore.js';

export const errorHandler = async (err, req, res, next) => {
  const statusCode = err.statusCode ?? 500;

  console.error(JSON.stringify({
    type: 'api_error',
    path: req.originalUrl,
    method: req.method,
    message: err.message,
    stack: process.env.NODE_ENV === 'production' ? undefined : err.stack
  }));

  try {
    await prisma.errorLog.create({
      data: {
        source: 'api',
        message: err.message,
        stack: err.stack,
        metadata: { path: req.originalUrl, method: req.method, details: err.details }
      }
    });
  } catch (storeError) {
    if (isDatabaseUnavailable(storeError)) {
      await localStore.createErrorLog({
        source: 'api',
        message: err.message,
        stack: err.stack,
        metadata: { path: req.originalUrl, method: req.method, details: err.details }
      }).catch(() => {});
    }
  }

  res.status(statusCode).json({
    error: err.message ?? 'Internal server error',
    details: err.details
  });
};
