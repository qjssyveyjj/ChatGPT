from datetime import datetime

from pydantic import BaseModel, Field


# ---------- Conversation ----------
class ConversationCreate(BaseModel):
    title: str = "新会话"


class ConversationUpdate(BaseModel):
    title: str


class ConversationOut(BaseModel):
    id: str
    title: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ---------- Message ----------
class Citation(BaseModel):
    index: int
    document_id: str
    source: str
    page: int | None = None
    snippet: str


class MessageOut(BaseModel):
    id: str
    role: str
    content: str
    citations: list[Citation] | None = None
    created_at: datetime


# ---------- Chat ----------
class ChatRequest(BaseModel):
    conversation_id: str | None = None
    message: str
    use_rag: bool = False
    document_ids: list[str] | None = None
    model: str | None = None
    temperature: float = Field(default=0.7, ge=0.0, le=2.0)


# ---------- Document ----------
class DocumentOut(BaseModel):
    id: str
    filename: str
    file_type: str
    status: str
    error: str | None = None
    chunk_count: int
    created_at: datetime

    class Config:
        from_attributes = True
