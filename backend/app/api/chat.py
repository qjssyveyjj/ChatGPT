import json
import uuid

from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from sqlalchemy import select

from app.core.config import settings
from app.core.llm import chat_client
from app.db.database import SessionLocal
from app.db.models import Conversation, Message
from app.rag import service
from app.schemas.models import ChatRequest

router = APIRouter(prefix="/api", tags=["chat"])

HISTORY_LIMIT = 20  # 仅保留最近 N 条消息作为上下文，避免超出模型窗口


def _sse(event: dict) -> str:
    return f"data: {json.dumps(event, ensure_ascii=False)}\n\n"


@router.post("/chat")
async def chat(payload: ChatRequest):
    async def event_stream():
        session = SessionLocal()
        try:
            # 1) 解析/创建会话
            conv = None
            if payload.conversation_id:
                conv = session.get(Conversation, payload.conversation_id)
            if conv is None:
                conv = Conversation(id=str(uuid.uuid4()), title="新会话")
                session.add(conv)
                session.flush()

            # 首条用户消息时用其内容生成标题
            existing_count = session.scalar(
                select(Message).where(Message.conversation_id == conv.id).limit(1)
            )
            if existing_count is None and conv.title in ("新会话", ""):
                conv.title = payload.message.strip()[:30] or "新会话"

            # 2) 落库用户消息
            user_msg = Message(
                id=str(uuid.uuid4()),
                conversation_id=conv.id,
                role="user",
                content=payload.message,
            )
            session.add(user_msg)
            session.commit()

            # 3) 历史上下文（不含本条之前已存在的，取最近若干条）
            history_rows = session.scalars(
                select(Message)
                .where(
                    Message.conversation_id == conv.id,
                    Message.id != user_msg.id,
                    Message.role.in_(["user", "assistant"]),
                )
                .order_by(Message.created_at.desc())
                .limit(HISTORY_LIMIT)
            ).all()
            history = [
                {"role": m.role, "content": m.content} for m in reversed(history_rows)
            ]

            # 4) RAG 检索 + 推送引用来源
            contexts: list[dict] = []
            if payload.use_rag:
                try:
                    contexts = await service.retrieve_context(
                        session, payload.message, payload.document_ids
                    )
                except Exception as exc:  # noqa: BLE001
                    yield _sse({"type": "error", "message": f"检索失败: {exc}"})
                    return
                if contexts:
                    yield _sse(
                        {"type": "citations", "data": service.citations_payload(contexts)}
                    )

            messages = service.build_messages(history, payload.message, contexts)

            # 5) 流式调用模型
            full = ""
            try:
                stream = await chat_client.chat.completions.create(
                    model=payload.model or settings.llm_model,
                    messages=messages,
                    temperature=payload.temperature,
                    stream=True,
                )
                async for chunk in stream:
                    if not chunk.choices:
                        continue
                    token = chunk.choices[0].delta.content or ""
                    if token:
                        full += token
                        yield _sse({"type": "delta", "content": token})
            except Exception as exc:  # noqa: BLE001
                yield _sse({"type": "error", "message": f"模型调用失败: {exc}"})
                return

            # 6) 落库助手消息 + done
            assistant_msg = Message(
                id=str(uuid.uuid4()),
                conversation_id=conv.id,
                role="assistant",
                content=full,
                citations=service.citations_to_json(contexts) if contexts else None,
            )
            session.add(assistant_msg)
            session.commit()

            yield _sse(
                {
                    "type": "done",
                    "conversation_id": conv.id,
                    "message_id": assistant_msg.id,
                    "title": conv.title,
                }
            )
        finally:
            session.close()

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
