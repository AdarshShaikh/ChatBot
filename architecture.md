# Architecture Notes

## Components

- Frontend: React + Vite chat UI, conversation sidebar, dashboard, cancellation, retry, and streaming rendering.
- Chat API: Express routes that persist conversations/messages and call the provider abstraction.
- LLM SDK: `llmWrapper`, `logger`, `ingestionClient`, and `retryQueue` capture and dispatch inference metadata without blocking user responses.
- Ingestion API: validates payloads, redacts PII, stores logs, and records ingestion failures.
- Database: PostgreSQL via Prisma with conversations, messages, providers, inference logs, and error logs.

## Sequence Flow

```text
User sends message
Frontend calls POST /api/chat/stream
Backend creates/resumes Conversation
Backend stores user Message
LLM wrapper starts timer and request metadata
Provider streams tokens from OpenAI
Backend forwards tokens to browser
Backend stores assistant Message
LLM wrapper finalizes usage/status/latency
SDK queues ingestion payload
Ingestion API validates, redacts previews/errors, and stores InferenceLog
Dashboard reads aggregated metrics from Prisma
```

## Ingestion Flow

The SDK dispatches logs asynchronously. When Redis is configured, BullMQ handles delivery retries. Otherwise, an in-memory queue retries with exponential backoff. Chat responses are never blocked by ingestion failures; persistent failures are written to structured process logs and can be captured by platform logging.

## Scaling Considerations

- Split chat API and ingestion API into separate deployments behind an internal service URL.
- Use Redis/BullMQ workers horizontally for ingestion bursts.
- Add database indexes for provider, status, and created timestamps.
- Partition `InferenceLog` by time if volume grows substantially.
- Add rate limits per API key/user/session.

## Failure Handling

- Provider errors are captured as failed inference logs.
- Ingestion validation errors return `400` and can be investigated from client logs.
- Queue delivery uses bounded retries with exponential backoff.
- Streaming cancellation aborts provider requests and marks active generation as cancelled.
