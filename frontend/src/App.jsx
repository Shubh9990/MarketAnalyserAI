import { useEffect, useState } from 'react'
import Sidebar from './components/Sidebar.jsx'
import ChatWindow from './components/ChatWindow.jsx'
import ChatInput from './components/ChatInput.jsx'
import Welcome from './components/Welcome.jsx'
import FormModal from './components/FormModal.jsx'
import { useChats } from './hooks/useChats.js'
import { checkHealth } from './api/chat.js'

export default function App() {
  const { chats, activeChat, activeId, isStreaming, sendMessage, stop, newChat, selectChat, deleteChat } = useChats()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [health, setHealth] = useState(null) // null = checking, {..} = ok, false = down

  useEffect(() => {
    checkHealth().then(setHealth).catch(() => setHealth(false))
  }, [])

  const closeOnMobile = () => setSidebarOpen(false)

  return (
    <div className="app">
      <Sidebar
        open={sidebarOpen}
        chats={chats}
        activeId={activeId}
        health={health}
        onNewChat={() => { newChat(); closeOnMobile() }}
        onSelect={(id) => { selectChat(id); closeOnMobile() }}
        onDelete={deleteChat}
        onClose={closeOnMobile}
      />

      <main className="main">
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setSidebarOpen(true)} aria-label="Open menu">☰</button>
          <h1 className="topbar-title">{activeChat ? activeChat.title : 'MarketAnalyserAI'}</h1>
        </header>

        {activeChat && activeChat.messages.length > 0 ? (
          <ChatWindow messages={activeChat.messages} />
        ) : (
          <Welcome onPick={sendMessage} disabled={isStreaming} />
        )}

        <ChatInput
          onSend={sendMessage}
          onStop={stop}
          isStreaming={isStreaming}
          onOpenForm={() => setFormOpen(true)}
        />

        <FormModal
          open={formOpen}
          onClose={() => setFormOpen(false)}
          onSubmit={sendMessage}
          disabled={isStreaming}
        />
      </main>
    </div>
  )
}
