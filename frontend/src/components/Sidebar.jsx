import { MessageSquare, Plus, RefreshCw } from 'lucide-react';

export default function Sidebar({ conversations, activeId, onSelect, onNew, onRefresh }) {
  return (
    <aside className="flex h-full w-full flex-col border-r border-stone-200 bg-stone-950 text-stone-50 md:w-80">
      <div className="flex items-center gap-2 border-b border-stone-800 p-4">
        <button
          className="flex h-10 flex-1 items-center justify-center gap-2 rounded-md bg-emerald-500 px-3 text-sm font-semibold text-stone-950 hover:bg-emerald-400"
          onClick={onNew}
          type="button"
        >
          <Plus size={18} /> New Chat
        </button>
        <button
          className="flex h-10 w-10 items-center justify-center rounded-md border border-stone-700 hover:bg-stone-800"
          onClick={onRefresh}
          type="button"
          title="Refresh conversations"
        >
          <RefreshCw size={17} />
        </button>
      </div>
      <div className="scrollbar-thin flex-1 overflow-y-auto p-3">
        {conversations.map((conversation) => (
          <button
            key={conversation.id}
            type="button"
            onClick={() => onSelect(conversation.id)}
            className={`mb-2 flex w-full items-start gap-3 rounded-md p-3 text-left text-sm transition ${
              activeId === conversation.id ? 'bg-stone-800' : 'hover:bg-stone-900'
            }`}
          >
            <MessageSquare className="mt-0.5 shrink-0" size={17} />
            <span className="min-w-0">
              <span className="block truncate font-medium">{conversation.title}</span>
              <span className="block truncate text-xs text-stone-400">
                {conversation.messages?.[0]?.content ?? 'No messages yet'}
              </span>
            </span>
          </button>
        ))}
      </div>
    </aside>
  );
}
