import { Bot, RotateCcw, Send, Square, User } from 'lucide-react';

export default function ChatWindow({
  messages,
  input,
  setInput,
  isStreaming,
  error,
  onSend,
  onCancel,
  onRetry
}) {
  return (
    <section className="flex min-h-0 flex-1 flex-col bg-[#f7f7f4]">
      <div className="border-b border-stone-200 bg-white px-5 py-4">
        <h1 className="text-lg font-semibold text-stone-950">Inference Logging Chatbot</h1>
        <p className="text-sm text-stone-500">Streaming chat with durable conversation history and async log ingestion.</p>
      </div>

      <div className="scrollbar-thin flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          {messages.length === 0 && (
            <div className="rounded-md border border-dashed border-stone-300 bg-white p-8 text-center">
              <h2 className="text-xl font-semibold text-stone-900">Start a conversation</h2>
              <p className="mt-2 text-sm text-stone-500">Ask something and watch the response stream while metadata is logged in the background.</p>
            </div>
          )}

          {messages.map((message) => (
            <div key={message.id} className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {message.role !== 'user' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-emerald-100 text-emerald-800">
                  <Bot size={18} />
                </div>
              )}
              <div className={`max-w-[82%] whitespace-pre-wrap rounded-md px-4 py-3 text-sm leading-6 shadow-sm ${
                message.role === 'user'
                  ? 'bg-stone-950 text-white'
                  : 'border border-stone-200 bg-white text-stone-900'
              }`}
              >
                {message.content}
                {message.pending && <span className="ml-1 inline-block animate-pulse">▌</span>}
              </div>
              {message.role === 'user' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-stone-200 text-stone-700">
                  <User size={18} />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {error && (
        <div className="mx-auto mb-3 flex w-full max-w-3xl items-center justify-between rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <span>{error}</span>
          <button className="flex items-center gap-1 font-semibold" onClick={onRetry} type="button">
            <RotateCcw size={16} /> Retry
          </button>
        </div>
      )}

      <form className="border-t border-stone-200 bg-white p-4" onSubmit={onSend}>
        <div className="mx-auto flex max-w-3xl gap-2">
          <textarea
            className="min-h-12 flex-1 resize-none rounded-md border border-stone-300 px-4 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
            placeholder="Send a message"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                onSend(event);
              }
            }}
          />
          {isStreaming ? (
            <button className="flex h-12 w-12 items-center justify-center rounded-md bg-red-500 text-white hover:bg-red-600" onClick={onCancel} type="button" title="Cancel response">
              <Square size={18} />
            </button>
          ) : (
            <button className="flex h-12 w-12 items-center justify-center rounded-md bg-emerald-500 text-stone-950 hover:bg-emerald-400" type="submit" title="Send message">
              <Send size={18} />
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
