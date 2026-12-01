"""Application settings, read from environment variables (or backend/.env)."""
import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent  # -> backend/
load_dotenv(BASE_DIR / ".env")


def _csv(value: str) -> list[str]:
    return [v.strip() for v in value.split(",") if v.strip()]


class Settings:
    # --- LLM ---
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    OPENAI_MODEL: str = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
    # Leave empty for api.openai.com. Set it to use any OpenAI-compatible
    # provider (Groq, OpenRouter, Together, a local Ollama server, ...).
    OPENAI_BASE_URL: str | None = os.getenv("OPENAI_BASE_URL") or None
    TEMPERATURE: float = float(os.getenv("TEMPERATURE", "0.2"))

    # --- Size limits (keep requests small for free tiers like Groq's 8,000 tokens/minute) ---
    # Rough max size of what we send to the model (prompt + history + tool data), in tokens.
    MAX_INPUT_TOKENS: int = int(os.getenv("MAX_INPUT_TOKENS", "5000"))
    # Max length of the AI's answer, in tokens (Groq counts this towards the limit too).
    MAX_OUTPUT_TOKENS: int = int(os.getenv("MAX_OUTPUT_TOKENS", "1800"))
    # Max characters returned by one tool call (~4 characters per token).
    MAX_TOOL_CHARS: int = int(os.getenv("MAX_TOOL_CHARS", "3000"))
    # How many earlier question/answer pairs the AI remembers in a chat.
    HISTORY_TURNS: int = int(os.getenv("HISTORY_TURNS", "3"))

    # --- Server ---
    HOST: str = os.getenv("HOST", "0.0.0.0")
    PORT: int = int(os.getenv("PORT", "8000"))
    CORS_ORIGINS: list[str] = _csv(
        os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
    )

    # --- Optional: Langfuse tracing (skipped when keys are empty) ---
    LANGFUSE_PUBLIC_KEY: str = os.getenv("LANGFUSE_PUBLIC_KEY", "")
    LANGFUSE_SECRET_KEY: str = os.getenv("LANGFUSE_SECRET_KEY", "")
    LANGFUSE_HOST: str = os.getenv("LANGFUSE_HOST", "https://cloud.langfuse.com")

    LOG_DIR: Path = BASE_DIR / "logs"

    @property
    def langfuse_enabled(self) -> bool:
        return bool(self.LANGFUSE_PUBLIC_KEY and self.LANGFUSE_SECRET_KEY)


settings = Settings()
