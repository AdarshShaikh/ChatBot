# LLM Inference Logging and Ingestion System

A production-style, lightweight chatbot platform for logging LLM inference metadata in near real time. It includes a React/Vite chat UI, Express APIs, Prisma/PostgreSQL persistence, async ingestion SDK, dashboard metrics, Docker Compose, and Kubernetes manifests.

## Architecture

```text
React Chat UI
  |  POST /api/chat/stream, /api/conversations, /api/dashboard
Express Chat API
  |  LLM wrapper captures request/response metadata
OpenAI GPT-4.1 Provider
  |  async non-blocking log dispatch
SDK retry queue / BullMQ
  |  POST /api/logs
Ingestion API -> PII redaction -> Prisma -> PostgreSQL
```

## Quick Start

1. Copy `.env.example` to `.env`. The local default provider is Ollama, so OpenAI is optional.
2. Install dependencies:

```bash
npm install
npm run install:all
```

3. Start PostgreSQL and Redis:

```bash
docker compose up postgres redis
```

4. Run migrations:

```bash
cd backend
npx prisma migrate dev
```

5. Start the app:

```bash
npm run dev
```

Frontend: `http://localhost:5173`  
Backend: `http://localhost:5000`

## Local Ollama Setup

Install Ollama, then pull the configured model:

```bash
ollama pull llama3.1
```

The backend uses:

```env
DEFAULT_PROVIDER=ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3.1
```

To use OpenAI instead, set `DEFAULT_PROVIDER=openai`, add `OPENAI_API_KEY`, and restart the backend.

## Docker Setup

```bash
cp .env.example .env
# add OPENAI_API_KEY
docker compose up --build
```

## API Examples

Create a chat response:

```bash
curl -X POST http://localhost:5000/api/chat \
  -H "Content-Type: application/json" \
  -d "{\"conversationId\": null, \"message\": \"Hello\"}"
```

Stream a chat response:

```bash
curl -N -X POST http://localhost:5000/api/chat/stream \
  -H "Content-Type: application/json" \
  -d "{\"conversationId\": null, \"message\": \"Explain inference logging\"}"
```

List conversations:

```bash
curl http://localhost:5000/api/conversations
```

Ingest a log:

```bash
curl -X POST http://localhost:5000/api/logs \
  -H "Content-Type: application/json" \
  -d "{\"requestId\":\"00000000-0000-4000-8000-000000000001\",\"provider\":\"openai\",\"model\":\"gpt-4.1\",\"status\":\"success\",\"latencyMs\":100,\"startedAt\":\"2026-05-25T00:00:00.000Z\",\"completedAt\":\"2026-05-25T00:00:01.000Z\"}"
```

## Environment

See `.env.example` for all variables. `LOG_SENDER_MODE=redis` uses BullMQ when Redis is available; `memory` uses an in-process retry queue.

## Screenshots

Add screenshots here after running locally:

- Chat interface
- Dashboard
- Conversation resume flow

## Tradeoffs

- Chat and ingestion run in one Express process for local simplicity, but ingestion is isolated by module and endpoint.
- OpenAI is fully implemented. Claude and Gemini provider adapters are structured for expansion and fail clearly unless configured.
- Streaming logs are sent after final completion so token usage, latency, and previews are complete.
- The memory retry queue is beginner-friendly; Redis/BullMQ is included for production-style async delivery.

## Future Improvements

- Split ingestion into a separately deployed service.
- Add auth and per-user conversation ownership.
- Add OpenTelemetry traces.
- Store streaming token deltas for deeper debugging.
- Add rate limiting and request budgets.
