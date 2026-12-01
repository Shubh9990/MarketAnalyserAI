import { useEffect, useRef, useState } from 'react'

export default function ChatInput({ onSend, onStop, isStreaming, onOpenForm }) {
  const [text, setText] = useState('')
  const ref = useRef(null)

  // auto-grow the textarea
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`
  }, [text])

  const submit = (e) => {
    e?.preventDefault()
    if (!text.trim() || isStreaming) return
    onSend(text)
    setText('')
  }

  return (
    <form className="input-bar" onSubmit={submit}>
      <div className="input-box">
        <button
          type="button"
          className="form-btn"
          onClick={onOpenForm}
          title="Quick analysis form"
          aria-label="Open quick analysis form"
        >📋</button>
        <textarea
          ref={ref}
          rows={1}
          value={text}
          placeholder="Ask about any stock, index or company…"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) submit(e)
          }}
        />
        {isStreaming ? (
          <button type="button" className="send-btn stop" onClick={onStop} aria-label="Stop">■</button>
        ) : (
          <button type="submit" className="send-btn" disabled={!text.trim()} aria-label="Send">↑</button>
        )}
      </div>
      <p className="disclaimer">AI-generated analysis can be wrong. Not financial advice.</p>
    </form>
  )
}
