// Options for the Quick Analysis form. Edit these lists to add stocks, sectors, etc.

export const MARKETS = [
  { value: 'IN', label: '🇮🇳 India (NSE)' },
  { value: 'US', label: '🇺🇸 United States' },
]

// needs: which extra fields each analysis type shows
export const ANALYSIS_TYPES = [
  { value: 'overview', label: '📌 Complete stock overview', needs: ['stock', 'period'] },
  { value: 'fundamental', label: '📑 Fundamental analysis (financials & ratios)', needs: ['stock'] },
  { value: 'price', label: '📈 Price trend & performance', needs: ['stock', 'period'] },
  { value: 'compare', label: '⚖️ Compare two stocks', needs: ['stock', 'stock2'] },
  { value: 'dividend', label: '💰 Dividends & income', needs: ['stock'] },
  { value: 'ownership', label: '🏛️ Shareholders & insider activity', needs: ['stock'] },
  { value: 'analyst', label: '🎯 Analyst ratings & target price', needs: ['stock'] },
  { value: 'news', label: '📰 Latest news & sentiment', needs: ['stock'] },
  { value: 'market', label: '🌐 Overall market / index overview', needs: ['period'] },
  { value: 'sector', label: '🏭 Sector overview', needs: ['sector', 'period'] },
  { value: 'ideas', label: '💡 Stock ideas for my goal', needs: ['sector'] },
]

export const STOCKS = {
  IN: [
    ['RELIANCE.NS', 'Reliance Industries'], ['TCS.NS', 'Tata Consultancy Services'],
    ['HDFCBANK.NS', 'HDFC Bank'], ['ICICIBANK.NS', 'ICICI Bank'], ['INFY.NS', 'Infosys'],
    ['SBIN.NS', 'State Bank of India'], ['BHARTIARTL.NS', 'Bharti Airtel'], ['ITC.NS', 'ITC'],
    ['LT.NS', 'Larsen & Toubro'], ['HINDUNILVR.NS', 'Hindustan Unilever'], ['KOTAKBANK.NS', 'Kotak Mahindra Bank'],
    ['AXISBANK.NS', 'Axis Bank'], ['BAJFINANCE.NS', 'Bajaj Finance'], ['MARUTI.NS', 'Maruti Suzuki'],
    ['TATAMOTORS.NS', 'Tata Motors'], ['SUNPHARMA.NS', 'Sun Pharma'], ['WIPRO.NS', 'Wipro'],
    ['HCLTECH.NS', 'HCL Technologies'], ['ASIANPAINT.NS', 'Asian Paints'], ['TITAN.NS', 'Titan Company'],
    ['ADANIENT.NS', 'Adani Enterprises'], ['TATASTEEL.NS', 'Tata Steel'], ['NTPC.NS', 'NTPC'],
    ['ZOMATO.NS', 'Zomato (Eternal)'], ['DMART.NS', 'Avenue Supermarts (DMart)'],
  ],
  US: [
    ['AAPL', 'Apple'], ['MSFT', 'Microsoft'], ['NVDA', 'NVIDIA'], ['GOOGL', 'Alphabet (Google)'],
    ['AMZN', 'Amazon'], ['META', 'Meta Platforms'], ['TSLA', 'Tesla'], ['BRK-B', 'Berkshire Hathaway'],
    ['JPM', 'JPMorgan Chase'], ['V', 'Visa'], ['JNJ', 'Johnson & Johnson'], ['WMT', 'Walmart'],
    ['NFLX', 'Netflix'], ['AMD', 'AMD'], ['KO', 'Coca-Cola'], ['DIS', 'Disney'],
  ],
}

export const SECTORS = [
  'IT / Technology', 'Banking & Finance', 'Pharma & Healthcare', 'Automobile', 'FMCG / Consumer',
  'Energy & Oil', 'Metals & Mining', 'Infrastructure & Capital Goods', 'Telecom', 'Real Estate',
]

export const PERIODS = [
  { value: '1 month', label: 'Last 1 month' },
  { value: '3 months', label: 'Last 3 months' },
  { value: '6 months', label: 'Last 6 months' },
  { value: '1 year', label: 'Last 1 year' },
  { value: '5 years', label: 'Last 5 years' },
]

export const GOALS = [
  { value: 'long', label: 'Long-term investing (3+ years)' },
  { value: 'short', label: 'Short-term trading (days–weeks)' },
  { value: 'income', label: 'Regular income (dividends)' },
  { value: 'learn', label: 'Just learning / research' },
]

export const RISKS = [
  { value: 'low', label: 'Low – safety first' },
  { value: 'medium', label: 'Medium – balanced' },
  { value: 'high', label: 'High – growth focused' },
]

export const STYLES = [
  { value: 'quick', label: 'Quick summary (5–6 bullet points)' },
  { value: 'detailed', label: 'Detailed report with tables' },
  { value: 'beginner', label: 'Simple, beginner-friendly language' },
]
