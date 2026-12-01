import { ANALYSIS_TYPES, GOALS, RISKS, STOCKS } from '../data/formOptions'

const nameOf = (market, ticker) => {
  const found = STOCKS[market]?.find(([t]) => t === ticker)
  return found ? `${found[1]} (${found[0]})` : ticker
}

/** Turn the form values into a clear, detailed prompt for the AI. */
export function buildPrompt(f) {
  const marketName = f.market === 'IN' ? 'Indian (NSE)' : 'US'
  const s1 = nameOf(f.market, f.stock)
  const s2 = nameOf(f.market, f.stock2)
  const goal = GOALS.find((g) => g.value === f.goal)?.label
  const risk = RISKS.find((r) => r.value === f.risk)?.label

  const tasks = {
    overview: `Give me a complete overview of ${s1} for the last ${f.period}: current price, price performance, company profile, key ratios (P/E, P/B, ROE, debt-to-equity, margins), recent financial trend, analyst view and latest news.`,
    fundamental: `Do a fundamental analysis of ${s1}: revenue and profit trend from the income statement, balance sheet strength, cash flow quality, and valuation ratios (P/E, P/B, PEG, ROE, ROA, debt-to-equity). Say whether it looks undervalued, fairly valued or overvalued and why.`,
    price: `Analyse the price trend of ${s1} over the last ${f.period}: starting vs current price, % return, highest and lowest price, volatility, and how it compares with its 50-day and 200-day averages and 52-week range.`,
    compare: `Compare ${s1} and ${s2} side by side in a table: current price, market cap, P/E, P/B, ROE, profit margin, debt-to-equity, revenue growth, dividend yield and analyst rating. Then say which looks stronger and why.`,
    dividend: `Analyse the dividends of ${s1}: dividend history, current dividend yield, payout ratio, consistency of payments, and whether the dividend looks sustainable based on cash flow.`,
    ownership: `Show the ownership of ${s1}: major shareholder breakdown, top institutional and mutual fund holders, and recent insider buying/selling. Explain what this says about confidence in the company.`,
    analyst: `Summarise analyst opinion on ${s1}: recommendation breakdown (strong buy / buy / hold / sell), how it has changed recently, mean target price and upside/downside from the current price.`,
    news: `Find the latest news on ${s1}, summarise the most important headlines, and tell me whether overall sentiment looks positive, negative or neutral and how it may affect the stock.`,
    market: `Give me an overview of the ${marketName} stock market for the last ${f.period}: performance of the main indices${f.market === 'IN' ? ' (Nifty 50, Sensex, Bank Nifty, and mid/small caps)' : ' (S&P 500, Nasdaq, Dow Jones)'}, key trends, and what is driving the market.`,
    sector: `Give me an overview of the ${f.sector} sector in the ${marketName} market for the last ${f.period}: 4–5 leading companies with their price, P/E and recent performance in a table, sector trends, and the outlook.`,
    ideas: `Suggest 4–5 ${marketName} stocks${f.sector && f.sector !== 'Any' ? ` from the ${f.sector} sector` : ''} worth researching for my goal and risk level. For each, show price, P/E, ROE, dividend yield and one line on why it fits.`,
  }

  const style = {
    quick: 'Keep the answer short: a quick summary in 5–6 bullet points.',
    detailed: 'Give a detailed report with clear headings and tables for the numbers.',
    beginner: 'Explain in simple, beginner-friendly language and briefly explain any financial terms you use.',
  }[f.style]

  return [
    tasks[f.type],
    `My investment goal: ${goal}. My risk appetite: ${risk}. Relate your conclusion to this.`,
    style,
    f.extra?.trim() ? `Also: ${f.extra.trim()}` : '',
  ].filter(Boolean).join('\n\n')
}

export const needsOf = (type) => ANALYSIS_TYPES.find((t) => t.value === type)?.needs || []
