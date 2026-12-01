import { useEffect } from 'react'
import AnalysisForm from './AnalysisForm.jsx'

export default function FormModal({ open, onClose, onSubmit, disabled }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal-header">
          <h3>📋 Quick analysis</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <AnalysisForm
          compact
          disabled={disabled}
          onSubmit={(prompt) => { onSubmit(prompt); onClose() }}
        />
      </div>
    </div>
  )
}
