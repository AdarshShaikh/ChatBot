import dotenv from 'dotenv';

dotenv.config();

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.BACKEND_PORT ?? 5000),
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  databaseUrl: process.env.DATABASE_URL,
  ingestionApiUrl: process.env.INGESTION_API_URL ?? 'http://localhost:5000/api/logs',
  logSenderMode: process.env.LOG_SENDER_MODE ?? 'memory',
  redisUrl: process.env.REDIS_URL,
  defaultProvider: process.env.DEFAULT_PROVIDER ?? 'openai',
  mockLlmEnabled: process.env.MOCK_LLM_ENABLED === 'true',
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL ?? 'http://localhost:11434',
  ollamaModel: process.env.OLLAMA_MODEL ?? 'llama3.1',
  openaiApiKey: process.env.OPENAI_API_KEY,
  openaiModel: process.env.OPENAI_MODEL ?? 'gpt-4.1',
  anthropicApiKey: process.env.ANTHROPIC_API_KEY,
  geminiApiKey: process.env.GEMINI_API_KEY
};
