export default function Sidebar({ open, chats, activeId, health, onNewChat, onSelect, onDelete, onClose }) {
  let status = { cls: 'checking', text: 'Connecting…' }
  if (health === false) status = { cls: 'down', text: 'Backend offline' }
  else if (health && !health.llm_configured) status = { cls: 'warn', text: 'API key missing' }
  else if (health) status = { cls: 'ok', text: `Online · ${health.model}` }

  return (
    <>
      <div className={`backdrop ${open ? 'show' : ''}`} onClick={onClose} />
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand">
          <img src="/logo.svg" alt="" className="brand-logo" />
          <span>MarketAnalyser<span className="brand-ai">AI</span></span>
        </div>

        <button className="new-chat-btn" onClick={onNewChat}>＋ New chat</button>

        <div className="chat-list">
          {chats.length === 0 && <p className="empty-list">No conversations yet</p>}
          {chats.map((c) => (
            <div
              key={c.id}
              className={`chat-item ${c.id === activeId ? 'active' : ''}`}
              onClick={() => onSelect(c.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && onSelect(c.id)}
            >
              <span className="chat-item-title">{c.title}</span>
              <button
                className="chat-item-delete"
                aria-label="Delete chat"
                onClick={(e) => { e.stopPropagation(); onDelete(c.id) }}
              >✕</button>
            </div>
          ))}
        </div>

        <div className={`status status-${status.cls}`}>
          <span className="dot" /> {status.text}
        </div>
      </aside>
    </>
  )
}
