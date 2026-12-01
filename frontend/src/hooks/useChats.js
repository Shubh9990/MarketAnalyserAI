import { useCallback, useEffect, useRef, useState } from 'react'
import { streamChat } from '../api/chat'

const STORAGE_KEY = 'marketanalyserai-chats'
const OLD_STORAGE_KEY = 'market-insight-chats' // chats saved before the rename

const newId = () =>
  (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`)

function loadChats() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(OLD_STORAGE_KEY))
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

/** Keeps the list of conversations (saved in localStorage) and handles sending messages. */
export function useChats() {
  const [chats, setChats] = useState(loadChats)
  const [activeId, setActiveId] = useState(null)
  const [isStreaming, setIsStreaming] = useState(false)
  const abortRef = useRef(null)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(chats))
    } catch { /* storage full or blocked */ }
  }, [chats])

  const activeChat = chats.find((c) => c.id === activeId) || null

  // Update the last (assistant) message of one chat
  const patchLastMessage = (chatId, patch) =>
    setChats((prev) =>
      prev.map((c) => {
        if (c.id !== chatId) return c
        const messages = [...c.messages]
        const last = messages[messages.length - 1]
        messages[messages.length - 1] = { ...last, ...(typeof patch === 'function' ? patch(last) : patch) }
        return { ...c, messages }
      }),
    )

  const sendMessage = useCallback(
    async (text) => {
      const content = text.trim()
      if (!content || isStreaming) return

      let chatId = activeId
      const userMsg = { id: newId(), role: 'user', content }
      const botMsg = { id: newId(), role: 'assistant', content: '', tools: [], status: 'streaming' }

      if (!chatId) {
        chatId = newId()
        const title = content.length > 48 ? `${content.slice(0, 48)}…` : content
        setChats((prev) => [{ id: chatId, title, createdAt: Date.now(), messages: [userMsg, botMsg] }, ...prev])
        setActiveId(chatId)
      } else {
        setChats((prev) =>
          prev.map((c) => (c.id === chatId ? { ...c, messages: [...c.messages, userMsg, botMsg] } : c)),
        )
      }

      const controller = new AbortController()
      abortRef.current = controller
      setIsStreaming(true)

      try {
        await streamChat({
          message: content,
          threadId: chatId,
          signal: controller.signal,
          onEvent: (ev) => {
            if (ev.type === 'token') patchLastMessage(chatId, (m) => ({ content: m.content + ev.content }))
            else if (ev.type === 'tool') patchLastMessage(chatId, (m) => ({ tools: [...(m.tools || []), ev.name] }))
            else if (ev.type === 'error') patchLastMessage(chatId, { status: 'error', error: ev.message })
          },
        })
        patchLastMessage(chatId, (m) => ({ status: m.status === 'error' ? 'error' : 'done' }))
      } catch (err) {
        if (err.name === 'AbortError') {
          patchLastMessage(chatId, { status: 'stopped' })
        } else {
          const msg = err.message === 'Failed to fetch'
            ? 'Could not reach the backend. Is the FastAPI server running on port 8000?'
            : err.message
          patchLastMessage(chatId, { status: 'error', error: msg })
        }
      } finally {
        setIsStreaming(false)
        abortRef.current = null
      }
    },
    [activeId, isStreaming],
  )

  const stop = useCallback(() => abortRef.current?.abort(), [])

  const newChat = useCallback(() => {
    if (isStreaming) abortRef.current?.abort()
    setActiveId(null)
  }, [isStreaming])

  const selectChat = useCallback((id) => {
    if (isStreaming) abortRef.current?.abort()
    setActiveId(id)
  }, [isStreaming])

  const deleteChat = useCallback((id) => {
    setChats((prev) => prev.filter((c) => c.id !== id))
    setActiveId((cur) => (cur === id ? null : cur))
  }, [])

  return { chats, activeChat, activeId, isStreaming, sendMessage, stop, newChat, selectChat, deleteChat }
}
