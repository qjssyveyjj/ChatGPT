import json

from app.core.config import settings
from app.core.llm import embed_query, embed_texts
from app.db.database import SessionLocal
from app.db.models import Chunk, Document
from app.rag import retrieve
from app.rag.chunk import chunk_blocks
from app.rag.parse import parse_document


async def ingest_document(document_id: str, file_path: str, file_type: str) -> None:
    """后台任务：解析 -> 切片 -> 向量化 -> 入库，并维护文档状态。"""
    session = SessionLocal()
    try:
        doc = session.get(Document, document_id)
        if doc is None:
            return

        blocks = parse_document(file_path, file_type)
        chunks = chunk_blocks(blocks, settings.chunk_size, settings.chunk_overlap)
        if not chunks:
            doc.status = "failed"
            doc.error = "未能从文档中提取到文本"
            session.commit()
            return

        embeddings = await embed_texts([c.content for c in chunks])

        for chunk, emb in zip(chunks, embeddings):
            row = Chunk(
                document_id=document_id,
                content=chunk.content,
                chunk_index=chunk.chunk_index,
                page=chunk.page,
            )
            session.add(row)
            session.flush()  # 拿到自增 id 作为向量表 rowid
            retrieve.add_chunk_vector(session, row.id, emb)

        doc.chunk_count = len(chunks)
        doc.status = "ready"
        doc.error = None
        session.commit()
    except Exception as exc:  # noqa: BLE001
        session.rollback()
        doc = session.get(Document, document_id)
        if doc is not None:
            doc.status = "failed"
            doc.error = str(exc)[:500]
            session.commit()
    finally:
        session.close()


async def retrieve_context(
    session, query: str, document_ids: list[str] | None
) -> list[dict]:
    """向量化问题并检索 Top-K 相关片段。"""
    query_embedding = await embed_query(query)
    return retrieve.search(
        session,
        query_embedding,
        top_k=settings.retrieve_top_k,
        document_ids=document_ids,
        min_score=settings.retrieve_min_score,
    )


SYSTEM_RAG = """你是文档问答助手。请仅基于下面提供的【参考资料】回答用户问题。
若资料中没有相关信息，请明确说明"根据现有资料无法回答"，不要编造内容。
回答时用 [1][2] 这样的标注指明引用了哪段资料。"""


def build_messages(history: list[dict], question: str, contexts: list[dict]) -> list[dict]:
    """拼装发送给模型的 messages。有检索结果时注入参考资料与引用要求。"""
    messages: list[dict] = []
    if contexts:
        context_text = "\n\n".join(
            f"[{i + 1}] (来源: {c['filename']}"
            + (f" 第{c['page']}页" if c.get("page") else "")
            + f") {c['content']}"
            for i, c in enumerate(contexts)
        )
        messages.append({"role": "system", "content": SYSTEM_RAG})
        messages.extend(history)
        messages.append(
            {
                "role": "user",
                "content": f"【参考资料】\n{context_text}\n\n【问题】\n{question}",
            }
        )
    else:
        messages.extend(history)
        messages.append({"role": "user", "content": question})
    return messages


def citations_payload(contexts: list[dict]) -> list[dict]:
    return [
        {
            "index": i + 1,
            "document_id": c["document_id"],
            "source": c["filename"],
            "page": c.get("page"),
            "snippet": c["content"][:200],
        }
        for i, c in enumerate(contexts)
    ]


def citations_to_json(contexts: list[dict]) -> str:
    return json.dumps(citations_payload(contexts), ensure_ascii=False)
