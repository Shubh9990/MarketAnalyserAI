import { useState } from 'react'
import {
  ANALYSIS_TYPES, GOALS, MARKETS, PERIODS, RISKS, SECTORS, STOCKS, STYLES,
} from '../data/formOptions'
import { buildPrompt, needsOf } from '../utils/buildPrompt'

const OTHER = '__other__'

const DEFAULTS = {
  market: 'IN', type: 'overview', stock: 'RELIANCE.NS', stock2: 'TCS.NS',
  sector: SECTORS[0], period: '1 year', goal: 'long', risk: 'medium', style: 'detailed', extra: '',
}

function Select({ label, value, onChange, options }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  )
}

/** Stock dropdown with an "Other" option that lets the user type any ticker. */
function StockPicker({ label, market, value, onChange }) {
  const list = STOCKS[market]
  const inList = list.some(([t]) => t === value)
  const [custom, setCustom] = useState(!inList && value !== '')

  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <select
        value={custom ? OTHER : value}
        onChange={(e) => {
          if (e.target.value === OTHER) { setCustom(true); onChange('') }
          else { setCustom(false); onChange(e.target.value) }
        }}
      >
        {list.map(([t, n]) => <option key={t} value={t}>{n} ({t})</option>)}
        <option value={OTHER}>✏️ Other – type a company or ticker…</option>
      </select>
      {custom && (
        <input
          className="field-input"
          autoFocus
          placeholder={market === 'IN' ? 'e.g. Zomato or PAYTM.NS' : 'e.g. Uber or UBER'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </label>
  )
}

export default function AnalysisForm({ onSubmit, disabled, compact = false }) {
  const [f, setF] = useState(DEFAULTS)
  const [showPreview, setShowPreview] = useState(false)
  const set = (key) => (value) => setF((prev) => ({ ...prev, [key]: value }))
  const needs = needsOf(f.type)

  const changeMarket = (market) =>
    setF((prev) => ({ ...prev, market, stock: STOCKS[market][0][0], stock2: STOCKS[market][1][0] }))

  const missing =
    (needs.includes('stock') && !f.stock.trim()) ||
    (needs.includes('stock2') && !f.stock2.trim()) ||
    (needs.includes('stock2') && f.stock.trim() === f.stock2.trim())

  const prompt = buildPrompt(f)

  const submit = (e) => {
    e.preventDefault()
    if (!missing && !disabled) onSubmit(prompt)
  }

  return (
    <form className={`analysis-form ${compact ? 'compact' : ''}`} onSubmit={submit}>
      <div className="form-grid">
        <Select label="Market" value={f.market} onChange={changeMarket} options={MARKETS} />
        <Select
          label="What do you want to know?"
          value={f.type}
          onChange={set('type')}
          options={ANALYSIS_TYPES}
        />

        {needs.includes('stock') && (
          <StockPicker
            key={`s1-${f.market}`}
            label={needs.includes('stock2') ? 'First stock' : 'Stock'}
            market={f.market}
            value={f.stock}
            onChange={set('stock')}
          />
        )}
        {needs.includes('stock2') && (
          <StockPicker key={`s2-${f.market}`} label="Second stock" market={f.market} value={f.stock2} onChange={set('stock2')} />
        )}
        {needs.includes('sector') && (
          <Select
            label="Sector"
            value={f.sector}
            onChange={set('sector')}
            options={(f.type === 'ideas' ? ['Any', ...SECTORS] : SECTORS).map((s) => ({ value: s, label: s }))}
          />
        )}
        {needs.includes('period') && (
          <Select label="Time period" value={f.period} onChange={set('period')} options={PERIODS} />
        )}

        <Select label="Your goal" value={f.goal} onChange={set('goal')} options={GOALS} />
        <Select label="Risk appetite" value={f.risk} onChange={set('risk')} options={RISKS} />
        <Select label="Answer style" value={f.style} onChange={set('style')} options={STYLES} />

        <label className="field field-wide">
          <span className="field-label">Anything else? <em>(optional)</em></span>
          <input
            className="field-input"
            placeholder="e.g. I already hold this stock — should I hold or exit?"
            value={f.extra}
            onChange={(e) => set('extra')(e.target.value)}
          />
        </label>
      </div>

      {needs.includes('stock2') && f.stock.trim() && f.stock.trim() === f.stock2.trim() && (
        <p className="form-warning">Pick two different stocks to compare.</p>
      )}

      <div className="form-actions">
        <button type="button" className="link-btn" onClick={() => setShowPreview((v) => !v)}>
          {showPreview ? 'Hide' : 'Show'} the question we'll ask
        </button>
        <button type="submit" className="primary-btn" disabled={missing || disabled}>
          🔍 Get analysis
        </button>
      </div>

      {showPreview && <pre className="prompt-preview">{prompt}</pre>}
    </form>
  )
}
