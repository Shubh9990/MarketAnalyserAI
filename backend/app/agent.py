"""Builds the LangChain/LangGraph agent that answers market questions using the tools."""
import json
from datetime import date

from langchain.agents import create_agent
from langchain.agents.middleware import AgentMiddleware, dynamic_prompt
from langchain_core.messages import AIMessage, HumanMessage, ToolMessage
from langchain_core.utils.function_calling import convert_to_openai_tool
from langchain_openai import ChatOpenAI
from langgraph.checkpoint.memory import MemorySaver

from app.config import settings
from app.logger import get_logger
from app.tools import ALL_TOOLS

logger = get_logger("agent")


def system_prompt() -> str:
    return f"""You are MarketAnalyserAI, a professional stock market analyst. Today is {date.today():%Y-%m-%d}.
- Use your tools for any data (prices, financials, news, holders, ratings). Never guess or invent numbers; if a tool fails, say so.
- If given a company name, call get_ticker first. Indian stocks: .NS (NSE) / .BO (BSE). Indices: ^NSEI Nifty 50, ^BSESN Sensex, ^NSEBANK Bank Nifty, ^CNXSMCP Nifty Smallcap, ^NSEMDCP50 Nifty Midcap.
- Call only the tools you really need (usually 1-4).
- Answer in clean Markdown with short headings, bullets and tables. Mention the currency.
- End analysis with one line: this is information, not financial advice."""


# ---------------------------------------------------------------------------
# Keeping requests small (free tiers such as Groq allow ~8,000 tokens per minute)
# ---------------------------------------------------------------------------
_CHARS_PER_TOKEN = 4
_TOOLS_TOKENS = len(json.dumps([convert_to_openai_tool(t) for t in ALL_TOOLS])) // _CHARS_PER_TOKEN


def _msg_chars(m) -> int:
    n = len(m.content) if isinstance(m.content, str) else len(json.dumps(m.content))
    if isinstance(m, AIMessage) and m.tool_calls:
        n += len(json.dumps(m.tool_calls))
    return n


def _shorten(m, limit: int):
    if isinstance(m.content, str) and len(m.content) > limit:
        return m.model_copy(update={"content": m.content[:limit] + " …(shortened)"})
    return m


def _fit_messages(messages: list) -> list:
    """Keep the current question with its tool results, plus a few earlier Q&A pairs, within the token budget."""
    last_human = max((i for i, m in enumerate(messages) if isinstance(m, HumanMessage)), default=0)
    current = list(messages[last_human:])

    # earlier turns: only the questions and final answers (no tool calls / raw tool data)
    earlier = [
        _shorten(m, 1200) for m in messages[:last_human]
        if isinstance(m, HumanMessage) or (isinstance(m, AIMessage) and m.content and not m.tool_calls)
    ][-settings.HISTORY_TURNS * 2:]

    budget = (settings.MAX_INPUT_TOKENS - _TOOLS_TOKENS - len(system_prompt()) // _CHARS_PER_TOKEN) * _CHARS_PER_TOKEN

    def size() -> int:
        return sum(_msg_chars(m) for m in earlier + current)

    while earlier and size() > budget:           # 1) forget the oldest history first
        earlier = earlier[2:] if len(earlier) > 1 else []
    limit = settings.MAX_TOOL_CHARS
    while size() > budget and limit > 400:        # 2) then shrink tool results
        limit //= 2
        current = [_shorten(m, limit) if isinstance(m, ToolMessage) else m for m in current]

    return earlier + current


@dynamic_prompt
def _prompt(request) -> str:
    return system_prompt()


class TrimMiddleware(AgentMiddleware):
    """Shrinks the messages right before every model call (works with stream and astream)."""

    def wrap_model_call(self, request, handler):
        return handler(request.override(messages=_fit_messages(request.messages)))

    async def awrap_model_call(self, request, handler):
        return await handler(request.override(messages=_fit_messages(request.messages)))


_trim = TrimMiddleware()


_agent = None


def get_agent():
    """Create the agent lazily so the server can start (and /health works) without an API key."""
    global _agent
    if _agent is None:
        if not settings.OPENAI_API_KEY:
            raise RuntimeError("OPENAI_API_KEY is not set. Add it to backend/.env and restart the server.")
        extra = {}
        if "gpt-oss" in settings.OPENAI_MODEL:
            # reasoning tokens count towards the limit; keep thinking short
            extra["reasoning_effort"] = "low"
        model = ChatOpenAI(
            model=settings.OPENAI_MODEL,
            api_key=settings.OPENAI_API_KEY,
            base_url=settings.OPENAI_BASE_URL,
            temperature=settings.TEMPERATURE,
            max_tokens=settings.MAX_OUTPUT_TOKENS,
            max_retries=6,        # waits and retries automatically on "rate limit" (429) errors
            streaming=True,
            **extra,
        )
        _agent = create_agent(
            model,
            tools=ALL_TOOLS,
            middleware=[_prompt, _trim],   # system prompt with today's date + size control
            checkpointer=MemorySaver(),    # remembers each chat (in RAM, lost on restart)
        )
        logger.info(f"Agent created with model {settings.OPENAI_MODEL} (tool schemas ≈ {_TOOLS_TOKENS} tokens)")
    return _agent
