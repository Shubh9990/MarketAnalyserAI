"""FastAPI entry point.

Run from the backend/ folder:
    uvicorn app.main:app --reload --port 8000
"""
import json
from contextlib import asynccontextmanager, nullcontext

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from langchain_core.messages import AIMessageChunk, HumanMessage

from app.agent import get_agent
from app.config import settings
from app.logger import get_logger
from app.schemas import ChatRequest, HealthResponse

logger = get_logger("main")

langfuse = None


@asynccontextmanager
async def lifespan(_app):
    yield
    if langfuse:
        langfuse.flush()


app = FastAPI(
    lifespan=lifespan,
    title="MarketAnalyserAI API",
    description="AI-powered stock market analysis (LangChain agent + Yahoo Finance tools)",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Optional Langfuse tracing
if settings.langfuse_enabled:
    try:
        from langfuse import Langfuse

        langfuse = Langfuse(
            public_key=settings.LANGFUSE_PUBLIC_KEY,
            secret_key=settings.LANGFUSE_SECRET_KEY,
            host=settings.LANGFUSE_HOST,
        )
        logger.info("Langfuse tracing enabled")
    except Exception as e:  # noqa: BLE001
        logger.warning(f"Langfuse disabled: {e}")


def _event(kind: str, **data) -> str:
    """One newline-delimited JSON event for the frontend."""
    return json.dumps({"type": kind, **data}, default=str) + "\n"


@app.get("/")
async def root():
    return {"name": "MarketAnalyserAI API", "docs": "/docs", "health": "/health"}


@app.get("/health", response_model=HealthResponse)
async def health():
    return HealthResponse(
        status="ok",
        model=settings.OPENAI_MODEL,
        llm_configured=bool(settings.OPENAI_API_KEY),
    )


@app.post("/api/chat")
async def chat(req: ChatRequest):
    """Stream the agent's answer as NDJSON events.

    Event types:
      {"type": "tool",  "name": "get_stock_price"}  - the agent is calling a tool
      {"type": "token", "content": "..."}             - a piece of the answer
      {"type": "error", "message": "..."}             - something went wrong
      {"type": "done"}                                - end of the answer
    """

    async def generate():
        full = ""
        trace = (
            langfuse.start_as_current_observation(as_type="span", name="chat-request", input=req.message)
            if langfuse else nullcontext()
        )
        try:
            with trace as span:
                if span is not None:
                    span.update(metadata={"thread_id": req.thread_id})

                agent = get_agent()
                config = {"configurable": {"thread_id": req.thread_id}}
                announced = set()

                async for chunk, meta in agent.astream(
                    {"messages": [HumanMessage(content=req.message)]},
                    config=config,
                    stream_mode="messages",
                ):
                    # Only stream the model's own text, not raw tool output.
                    if not isinstance(chunk, AIMessageChunk):
                        continue
                    for tc in chunk.tool_call_chunks or []:
                        name = tc.get("name")
                        if name and tc.get("id") not in announced:
                            announced.add(tc.get("id"))
                            yield _event("tool", name=name)
                    text = chunk.content if isinstance(chunk.content, str) else "".join(
                        p.get("text", "") for p in chunk.content if isinstance(p, dict)
                    )
                    if text:
                        full += text
                        yield _event("token", content=text)

                if span is not None:
                    span.update(output=full)
        except Exception as e:  # noqa: BLE001
            logger.error(f"Chat error (thread {req.thread_id}): {e}")
            yield _event("error", message=str(e))
        yield _event("done")

    return StreamingResponse(
        generate(),
        media_type="application/x-ndjson",
        headers={"Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no"},
    )


