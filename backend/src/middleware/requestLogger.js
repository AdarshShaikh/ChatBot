export const requestLogger = (req, res, next) => {
  const startedAt = Date.now();
  res.on('finish', () => {
    const latencyMs = Date.now() - startedAt;
    console.log(JSON.stringify({
      type: 'http_request',
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      latencyMs
    }));
  });
  next();
};
