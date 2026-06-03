from openai import AsyncOpenAI

from app.core.config import settings

# 对话模型客户端（DeepSeek 等 OpenAI 兼容服务）
chat_client = AsyncOpenAI(
    api_key=settings.llm_api_key or "missing-key",
    base_url=settings.llm_base_url,
)

# Embedding 客户端（可与对话不同提供商）
embedding_client = AsyncOpenAI(
    api_key=settings.effective_embedding_api_key or "missing-key",
    base_url=settings.embedding_base_url,
)


async def embed_texts(texts: list[str]) -> list[list[float]]:
    """批量向量化。入库与查询必须使用同一模型，保证向量空间一致。"""
    if not texts:
        return []
    resp = await embedding_client.embeddings.create(
        model=settings.embedding_model,
        input=texts,
    )
    return [item.embedding for item in resp.data]


async def embed_query(text: str) -> list[float]:
    vectors = await embed_texts([text])
    return vectors[0]
