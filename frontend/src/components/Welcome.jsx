import { useState } from 'react'
import AnalysisForm from './AnalysisForm.jsx'

const SUGGESTIONS = [
  { icon: '📊', text: "Analyze the Indian stock market with today's key signals" },
  { icon: '🧭', text: 'Analyse conditions of Large, Mid and Small Cap in the Indian market' },
  { icon: '🏦', text: 'Compare HDFC Bank and ICICI Bank on valuation and profitability' },
  { icon: '📰', text: 'What is the latest news on Reliance Industries?' },
]

export default function Welcome({ onPick, disabled }) {
  const [tab, setTab] = useState('form')

  return (
    <div className="welcome">
      <img src="/logo.svg" alt="" className="welcome-logo" />
      <h1 className="welcome-title">MarketAnalyser<span className="brand-ai">AI</span></h1>
      <h2>What would you like to analyse today?</h2>
      <p className="welcome-sub">
        Pick a few options and get a full analysis — no typing needed. Live data from Yahoo Finance.
      </p>

      <div className="tabs">
        <button className={`tab ${tab === 'form' ? 'active' : ''}`} onClick={() => setTab('form')}>📋 Quick analysis</button>
        <button className={`tab ${tab === 'ideas' ? 'active' : ''}`} onClick={() => setTab('ideas')}>💬 Popular questions</button>
      </div>

      {tab === 'form' ? (
        <AnalysisForm onSubmit={onPick} disabled={disabled} />
      ) : (
        <div className="suggestions">
          {SUGGESTIONS.map((s) => (
            <button key={s.text} className="suggestion" onClick={() => onPick(s.text)}>
              <span className="suggestion-icon">{s.icon}</span>
              <span>{s.text}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
