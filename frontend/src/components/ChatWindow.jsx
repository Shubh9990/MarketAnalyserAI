import { useEffect, useRef } from 'react'
import Message from './Message.jsx'

export default function ChatWindow({ messages }) {
  const bottomRef = useRef(null)
  const last = messages[messages.length - 1]

  // keep scrolled to the newest text while the answer streams in
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length, last?.content, last?.tools?.length])

  return (
    <div className="chat-window">
      <div className="messages">
        {messages.map((m, i) => (
          <Message
            key={m.id}
            message={m}
            // the user's question this answer replies to (used as the PDF report's request)
            question={m.role === 'assistant' && messages[i - 1]?.role === 'user' ? messages[i - 1].content : ''}
          />
        ))}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}
