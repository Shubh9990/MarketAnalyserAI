import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

// "get_stock_price" -> "stock price"
const toolLabel = (name) => name.replace(/^get_/, '').replace(/_/g, ' ')

export default function Message({ message, question = '' }) {
  const { role, content, tools = [], status, error } = message
  const [pdfState, setPdfState] = useState('idle') // idle | working | failed

  const downloadPdf = async () => {
    setPdfState('working')
    try {
      // loaded on demand so the PDF library doesn't slow down the app
      const { downloadReportPdf } = await import('../utils/exportPdf.js')
      await downloadReportPdf({ content, question, tools, incomplete: status === 'stopped' })
      setPdfState('idle')
    } catch (err) {
      console.error('PDF export failed', err)
      setPdfState('failed')
    }
  }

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

        {content && (status === 'done' || status === 'stopped') && (
          <div className="msg-actions">
            <button
              className="pdf-btn"
              onClick={downloadPdf}
              disabled={pdfState === 'working'}
              title="Download this answer as a PDF report"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" />
              </svg>
              {pdfState === 'working' ? 'Preparing PDF…' : 'Download PDF'}
            </button>
            {pdfState === 'failed' && <span className="error">Couldn't create the PDF. Please try again.</span>}
          </div>
        )}

        {status === 'stopped' && <p className="note">⏹ Stopped</p>}
        {status === 'error' && <p className="error">⚠️ {error}</p>}
      </div>
    </div>
  )
}
