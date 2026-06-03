import sqlite_vec
from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.core.config import settings


class Base(DeclarativeBase):
    pass


# check_same_thread=False: FastAPI 在不同线程间复用连接（同步 ORM + 异步路由）
engine = create_engine(
    settings.database_url,
    connect_args={"check_same_thread": False},
    echo=False,
)


@event.listens_for(engine, "connect")
def _load_sqlite_extensions(dbapi_conn, _connection_record):
    """每个新连接都需启用并加载 sqlite-vec 扩展。"""
    dbapi_conn.enable_load_extension(True)
    sqlite_vec.load(dbapi_conn)
    dbapi_conn.enable_load_extension(False)
    dbapi_conn.execute("PRAGMA foreign_keys=ON")


SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


def init_db() -> None:
    """建表：ORM 普通表 + sqlite-vec 虚拟向量表。"""
    # 延迟导入以确保模型已注册到 Base.metadata
    from app import db  # noqa: F401
    from app.db import models  # noqa: F401

    Base.metadata.create_all(bind=engine)

    with engine.begin() as conn:
        conn.execute(
            text(
                f"""
                CREATE VIRTUAL TABLE IF NOT EXISTS vec_chunks USING vec0(
                    embedding float[{settings.embedding_dim}] distance_metric=cosine
                )
                """
            )
        )


def get_db():
    """FastAPI 依赖：提供一个会话并保证关闭。"""
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()
