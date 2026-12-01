"""The 16 Yahoo Finance tools the AI agent can call.

Every tool returns a compact JSON string: only the most useful rows/fields, rounded numbers,
and a hard size cap (MAX_TOOL_CHARS). This keeps requests small enough for free LLM tiers.
"""
import json
import time
from typing import Any, Callable

import pandas as pd
import requests
import yfinance as yf
from langchain_core.tools import tool

from app.config import settings
from app.logger import get_logger

logger = get_logger("tools")

# Most useful rows of each financial statement
INCOME_ROWS = [
    "Total Revenue", "Gross Profit", "Operating Income", "EBITDA", "Net Income",
    "Diluted EPS", "Basic EPS", "Interest Expense",
]
BALANCE_ROWS = [
    "Total Assets", "Total Liabilities Net Minority Interest", "Stockholders Equity",
    "Total Debt", "Net Debt", "Cash And Cash Equivalents", "Current Assets",
    "Current Liabilities", "Working Capital",
]
CASHFLOW_ROWS = [
    "Operating Cash Flow", "Capital Expenditure", "Free Cash Flow", "Investing Cash Flow",
    "Financing Cash Flow", "Cash Dividends Paid", "Repurchase Of Capital Stock",
]


# ----------------------------------------------------------------------------
# Helpers
# ----------------------------------------------------------------------------
def _key(k: Any) -> str:
    return str(k.date()) if hasattr(k, "date") else str(k)


def _num(v: Any) -> Any:
    """Round numbers and shorten big ones (1234567890 -> '1.23B')."""
    if v is None or (isinstance(v, float) and pd.isna(v)):
        return None
    if isinstance(v, (int, float)):
        a = abs(v)
        if a >= 1e12: return f"{v / 1e12:.2f}T"
        if a >= 1e9: return f"{v / 1e9:.2f}B"
        if a >= 1e6: return f"{v / 1e6:.2f}M"
        return round(v, 4) if isinstance(v, float) else v
    return v


def _statement(df: pd.DataFrame, rows: list[str], periods: int = 4) -> Any:
    """Pick key rows and the latest periods of a financial statement."""
    if df is None or df.empty:
        return None
    df = df.iloc[:, :periods]
    picked = [r for r in rows if r in df.index] or list(df.index[:10])
    return {_key(col): {r: _num(df.at[r, col]) for r in picked} for col in df.columns}


def _table(df: pd.DataFrame, cols: list[str] | None = None, rows: int = 10) -> Any:
    """First N rows of a table as a list of small dicts."""
    if df is None or df.empty:
        return None
    df = df.head(rows)
    if cols:
        df = df[[c for c in cols if c in df.columns]]
    return [{k: (_key(v) if hasattr(v, "date") else _num(v)) for k, v in rec.items()}
            for rec in df.to_dict(orient="records")]


def _series(s: pd.Series, last: int = 12) -> Any:
    if s is None or s.empty:
        return None
    return {_key(k): _num(v) for k, v in s.tail(last).items()}


def _to_text(result: Any) -> str:
    """JSON-encode and enforce the size cap."""
    text = json.dumps(result, default=str, separators=(",", ":"))
    limit = settings.MAX_TOOL_CHARS
    if len(text) > limit:
        text = text[:limit] + '..."(truncated)"'
    return text


def _run(label: str, ticker: str, fetch: Callable[[yf.Ticker], Any]) -> str:
    """Shared wrapper: validate, fetch, compact, time and log."""
    if not ticker or not isinstance(ticker, str):
        return "Error: Invalid ticker provided. Please provide a valid ticker symbol."
    ticker = ticker.strip().upper()
    start = time.time()
    try:
        result = fetch(yf.Ticker(ticker))
        if result in (None, {}, []):
            return f"No {label} available for {ticker}."
        logger.info(f"{label} for {ticker} fetched in {time.time() - start:.2f}s")
        return _to_text(result)
    except Exception as e:  # noqa: BLE001
        logger.error(f"Failed to fetch {label} for {ticker}: {e}")
        return f"Error: Failed to retrieve {label} for {ticker}. Check the ticker or try again later."


# ----------------------------------------------------------------------------
# Tools
# ----------------------------------------------------------------------------
@tool
def get_stock_price(ticker: str):
    """Current price of a ticker (e.g. AAPL, RELIANCE.NS, ^NSEI) with day range and change."""
    def fetch(t: yf.Ticker):
        info = t.info
        price = info.get("regularMarketPrice") or info.get("currentPrice")
        if price is None:
            return None
        prev = info.get("regularMarketPreviousClose")
        return {
            "ticker": t.ticker, "name": info.get("shortName"), "price": price,
            "currency": info.get("currency"), "previous_close": prev,
            "change_pct": round((price - prev) / prev * 100, 2) if prev else None,
            "day_low": info.get("dayLow"), "day_high": info.get("dayHigh"),
            "52w_low": info.get("fiftyTwoWeekLow"), "52w_high": info.get("fiftyTwoWeekHigh"),
        }
    return _run("stock price", ticker, fetch)


@tool
def get_historical_data(ticker: str, start_date: str, end_date: str):
    """Price performance of a ticker between start_date and end_date (YYYY-MM-DD): summary stats plus ~12 sampled closing prices."""
    def fetch(t: yf.Ticker):
        df = t.history(start=start_date, end=end_date)
        if df.empty:
            return None
        close = df["Close"]
        step = max(1, len(close) // 12)
        sampled = close.iloc[::step]
        if sampled.index[-1] != close.index[-1]:
            sampled = pd.concat([sampled, close.iloc[[-1]]])
        returns = close.pct_change().dropna()
        return {
            "start": {"date": _key(close.index[0]), "close": round(close.iloc[0], 2)},
            "end": {"date": _key(close.index[-1]), "close": round(close.iloc[-1], 2)},
            "return_pct": round((close.iloc[-1] / close.iloc[0] - 1) * 100, 2),
            "high": {"date": _key(df["High"].idxmax()), "price": round(df["High"].max(), 2)},
            "low": {"date": _key(df["Low"].idxmin()), "price": round(df["Low"].min(), 2)},
            "daily_volatility_pct": round(returns.std() * 100, 2) if len(returns) > 1 else None,
            "avg_volume": _num(float(df["Volume"].mean())),
            "trading_days": len(df),
            "sampled_closes": {_key(k): round(v, 2) for k, v in sampled.items()},
        }
    return _run("historical data", ticker, fetch)


@tool
def get_stock_news(ticker: str):
    """Latest 5 news headlines for a ticker with short summaries."""
    def fetch(t: yf.Ticker):
        items = []
        for n in (t.news or [])[:5]:
            c = n.get("content", n)
            provider = c.get("provider")
            items.append({
                "title": c.get("title"),
                "publisher": provider.get("displayName") if isinstance(provider, dict) else c.get("publisher"),
                "date": str(c.get("pubDate") or c.get("providerPublishTime") or "")[:10],
                "summary": (c.get("summary") or "")[:200],
            })
        return items or None
    return _run("news", ticker, fetch)


@tool
def get_balance_sheet(ticker: str):
    """Key balance sheet items (assets, liabilities, equity, debt, cash) for the last 4 years."""
    return _run("balance sheet", ticker, lambda t: _statement(t.balance_sheet, BALANCE_ROWS))


@tool
def get_income_statement(ticker: str):
    """Key income statement items (revenue, profits, EPS) for the last 4 years."""
    return _run("income statement", ticker, lambda t: _statement(t.financials, INCOME_ROWS))


@tool
def get_cash_flow(ticker: str):
    """Key cash flow items (operating cash flow, capex, free cash flow, dividends) for the last 4 years."""
    return _run("cash flow statement", ticker, lambda t: _statement(t.cashflow, CASHFLOW_ROWS))


@tool
def get_company_info(ticker: str):
    """Company profile and key ratios: sector, market cap, P/E, P/B, ROE, margins, debt, growth, 52-week range, analyst target."""
    keys = [
        "longName", "sector", "industry", "country", "currency", "currentPrice", "marketCap",
        "trailingPE", "forwardPE", "priceToBook", "pegRatio", "trailingEps", "dividendYield",
        "payoutRatio", "beta", "profitMargins", "operatingMargins", "returnOnEquity",
        "returnOnAssets", "debtToEquity", "currentRatio", "revenueGrowth", "earningsGrowth",
        "totalRevenue", "totalDebt", "totalCash", "fiftyTwoWeekHigh", "fiftyTwoWeekLow",
        "fiftyDayAverage", "twoHundredDayAverage", "targetMeanPrice", "recommendationKey",
    ]

    def fetch(t: yf.Ticker):
        info = t.info
        data = {k: _num(info.get(k)) for k in keys if info.get(k) is not None}
        if info.get("longBusinessSummary"):
            data["about"] = info["longBusinessSummary"][:300]
        return data or None
    return _run("company info", ticker, fetch)


@tool
def get_dividends(ticker: str):
    """Last 12 dividend payments of a ticker."""
    return _run("dividends", ticker, lambda t: _series(t.dividends, 12))


@tool
def get_splits(ticker: str):
    """Stock split history of a ticker."""
    return _run("stock splits", ticker, lambda t: _series(t.splits, 10))


@tool
def get_institutional_holders(ticker: str):
    """Top 10 institutional holders of a ticker."""
    return _run("institutional holders", ticker,
                lambda t: _table(t.institutional_holders, ["Holder", "pctHeld", "Shares", "Date Reported"]))


@tool
def get_major_shareholders(ticker: str):
    """Major shareholder breakdown (% held by insiders and institutions)."""
    def fetch(t: yf.Ticker):
        df = t.major_holders
        if df is None or df.empty:
            return None
        return {str(i): _num(v) for i, v in df.iloc[:, 0].items()}
    return _run("major shareholders", ticker, fetch)


@tool
def get_mutual_fund_holders(ticker: str):
    """Top 10 mutual fund holders of a ticker."""
    return _run("mutual fund holders", ticker,
                lambda t: _table(t.mutualfund_holders, ["Holder", "pctHeld", "Shares", "Date Reported"]))


@tool
def get_insider_transactions(ticker: str):
    """Latest 10 insider buy/sell transactions of a ticker."""
    return _run("insider transactions", ticker,
                lambda t: _table(t.insider_transactions, ["Start Date", "Insider", "Position", "Transaction", "Shares", "Value"]))


@tool
def get_analyst_recommendations(ticker: str):
    """Analyst recommendation counts (strong buy / buy / hold / sell) for recent months."""
    return _run("analyst recommendations", ticker, lambda t: _table(t.recommendations, rows=4))


@tool
def get_analyst_recommendations_summary(ticker: str):
    """Analyst recommendations summary of a ticker."""
    return _run("analyst recommendations summary", ticker, lambda t: _table(t.recommendations_summary, rows=4))


@tool
def get_ticker(company_name: str):
    """Find the ticker symbol for a company name. Indian NSE tickers end in .NS, BSE in .BO."""
    if not company_name or not isinstance(company_name, str):
        return "Error: Invalid company name provided."
    try:
        resp = requests.get(
            "https://query2.finance.yahoo.com/v1/finance/search",
            params={"q": company_name, "quotesCount": 5, "newsCount": 0},
            headers={"User-Agent": "Mozilla/5.0"},
            timeout=10,
        )
        resp.raise_for_status()
        quotes = resp.json().get("quotes", [])
        if not quotes:
            return f"No ticker found for '{company_name}'."
        return _to_text([
            {"symbol": q.get("symbol"), "name": q.get("shortname") or q.get("longname"), "exchange": q.get("exchDisp")}
            for q in quotes
        ])
    except Exception as e:  # noqa: BLE001
        logger.error(f"Failed to find ticker for {company_name}: {e}")
        return "Error: Failed to retrieve ticker. Please try again later."


ALL_TOOLS = [
    get_stock_price, get_historical_data, get_stock_news, get_balance_sheet, get_income_statement,
    get_cash_flow, get_company_info, get_dividends, get_splits, get_institutional_holders,
    get_major_shareholders, get_mutual_fund_holders, get_insider_transactions,
    get_analyst_recommendations, get_analyst_recommendations_summary, get_ticker,
]
