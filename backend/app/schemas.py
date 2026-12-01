"""Request / response models for the API."""
from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=4000, description="The user's question")
    thread_id: str = Field(..., min_length=1, max_length=100, description="Conversation id (keeps memory per chat)")


class HealthResponse(BaseModel):
    status: str
    model: str
    llm_configured: bool
