import os
import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.database import get_db
from app.db.models import Chunk, Document
from app.rag import retrieve, service
from app.schemas.models import DocumentOut

router = APIRouter(prefix="/api/documents", tags=["documents"])

ALLOWED_EXT = {"pdf", "docx", "doc", "txt", "md", "markdown"}


@router.get("", response_model=list[DocumentOut])
def list_documents(db: Session = Depends(get_db)):
    stmt = select(Document).order_by(Document.created_at.desc())
    return db.scalars(stmt).all()


@router.post("", response_model=DocumentOut)
async def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    filename = file.filename or "untitled"
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in ALLOWED_EXT:
        raise HTTPException(
            status_code=400, detail=f"不支持的文件类型 .{ext}（支持: {sorted(ALLOWED_EXT)}）"
        )

    os.makedirs(settings.upload_dir, exist_ok=True)
    doc_id = str(uuid.uuid4())
    saved_path = os.path.join(settings.upload_dir, f"{doc_id}.{ext}")
    with open(saved_path, "wb") as f:
        f.write(await file.read())

    doc = Document(id=doc_id, filename=filename, file_type=ext, status="processing")
    db.add(doc)
    db.commit()
    db.refresh(doc)

    # 解析/向量化耗时，放后台执行
    background_tasks.add_task(service.ingest_document, doc_id, saved_path, ext)
    return doc


@router.delete("/{document_id}")
def delete_document(document_id: str, db: Session = Depends(get_db)):
    doc = db.get(Document, document_id)
    if doc is None:
        raise HTTPException(status_code=404, detail="文档不存在")

    chunk_ids = db.scalars(
        select(Chunk.id).where(Chunk.document_id == document_id)
    ).all()
    retrieve.delete_chunk_vectors(db, list(chunk_ids))
    db.delete(doc)  # 级联删除 chunks
    db.commit()
    return {"ok": True}
