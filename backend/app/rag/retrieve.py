import sqlite_vec
from sqlalchemy import text
from sqlalchemy.orm import Session


def add_chunk_vector(session: Session, rowid: int, embedding: list[float]) -> None:
    """把某条 chunk 的向量写入 vec_chunks（rowid 与 chunks 表对应）。"""
    session.execute(
        text("INSERT INTO vec_chunks(rowid, embedding) VALUES (:rid, :emb)"),
        {"rid": rowid, "emb": sqlite_vec.serialize_float32(embedding)},
    )


def delete_chunk_vectors(session: Session, rowids: list[int]) -> None:
    if not rowids:
        return
    for rid in rowids:
        session.execute(text("DELETE FROM vec_chunks WHERE rowid = :rid"), {"rid": rid})


def search(
    session: Session,
    query_embedding: list[float],
    top_k: int,
    document_ids: list[str] | None = None,
    min_score: float = 0.0,
) -> list[dict]:
    """向量近邻检索，返回带来源信息的片段（按相似度降序）。

    cosine distance 越小越相似，score = 1 - distance。
    """
    # 多取一些候选，便于按 document_ids 过滤后仍有足够结果
    candidate_k = top_k * 5 if document_ids else top_k
    rows = session.execute(
        text(
            """
            SELECT rowid, distance
            FROM vec_chunks
            WHERE embedding MATCH :q AND k = :k
            ORDER BY distance
            """
        ),
        {"q": sqlite_vec.serialize_float32(query_embedding), "k": candidate_k},
    ).fetchall()

    if not rows:
        return []

    rowid_to_distance = {r[0]: r[1] for r in rows}
    rowids = list(rowid_to_distance.keys())

    placeholders = ",".join(f":id{i}" for i in range(len(rowids)))
    params = {f"id{i}": rid for i, rid in enumerate(rowids)}
    sql = f"""
        SELECT c.id, c.content, c.page, c.document_id, d.filename
        FROM chunks c JOIN documents d ON d.id = c.document_id
        WHERE c.id IN ({placeholders})
    """
    if document_ids:
        doc_ph = ",".join(f":doc{i}" for i in range(len(document_ids)))
        sql += f" AND c.document_id IN ({doc_ph})"
        for i, did in enumerate(document_ids):
            params[f"doc{i}"] = did

    chunk_rows = session.execute(text(sql), params).fetchall()

    results: list[dict] = []
    for row in chunk_rows:
        distance = rowid_to_distance.get(row[0], 1.0)
        score = 1.0 - float(distance)
        if score < min_score:
            continue
        results.append(
            {
                "chunk_id": row[0],
                "content": row[1],
                "page": row[2],
                "document_id": row[3],
                "filename": row[4],
                "score": score,
            }
        )

    results.sort(key=lambda x: x["score"], reverse=True)
    return results[:top_k]
