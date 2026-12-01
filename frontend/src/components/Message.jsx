import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

// "get_stock_price" -> "stock price"
const toolLabel = (name) => name.replace(/^get_/, '').replace(/_/g, ' ')

export default function Message({ message }) {
  const { role, content, tools = [], status, error } = message

  if (role === 'user') {
    return (
      <div className="msg msg-user">
        <div className="bubble">{content}</div>
      </div>
    )
  }

  const thinking = status === 'streaming' && !content

  return (
    <div className="msg msg-bot">
      <img src="/logo.svg" alt="" className="avatar" />
      <div className="bot-body">
        {tools.length > 0 && (
          <div className="tools">
            {[...new Set(tools)].map((t) => (
              <span key={t} className="tool-chip">🔧 {toolLabel(t)}</span>
            ))}
          </div>
        )}

        {thinking && (
          <div className="typing"><span /><span /><span /></div>
        )}

        {content && (
          <div className="markdown">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                a: (props) => <a {...props} target="_blank" rel="noreferrer" />,
                table: (props) => <div className="table-wrap"><table {...props} /></div>,
              }}
            >
              {content}
            </ReactMarkdown>
            {status === 'streaming' && <span className="cursor" />}
          </div>
        )}

        {status === 'stopped' && <p className="note">⏹ Stopped</p>}
        {status === 'error' && <p className="error">⚠️ {error}</p>}
      </div>
    </div>
  )
}
