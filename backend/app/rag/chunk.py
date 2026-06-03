import re

from app.rag.parse import ParsedBlock


class TextChunk:
    def __init__(self, content: str, chunk_index: int, page: int | None):
        self.content = content
        self.chunk_index = chunk_index
        self.page = page


def _split_paragraphs(text: str) -> list[str]:
    # 先按空行分段，再对超长段按句子粒度细分
    paragraphs = re.split(r"\n\s*\n", text)
    pieces: list[str] = []
    for para in paragraphs:
        para = para.strip()
        if not para:
            continue
        pieces.extend(re.split(r"(?<=[。！？.!?\n])", para))
    return [p.strip() for p in pieces if p.strip()]


def chunk_blocks(
    blocks: list[ParsedBlock], chunk_size: int, overlap: int
) -> list[TextChunk]:
    """将解析块切片：按语义边界聚合到接近 chunk_size，相邻片段保留 overlap 重叠。"""
    chunks: list[TextChunk] = []
    index = 0

    for block in blocks:
        pieces = _split_paragraphs(block.text)
        buffer = ""
        for piece in pieces:
            if len(buffer) + len(piece) <= chunk_size:
                buffer += piece
            else:
                if buffer:
                    chunks.append(TextChunk(buffer.strip(), index, block.page))
                    index += 1
                    tail = buffer[-overlap:] if overlap > 0 else ""
                    buffer = tail + piece
                else:
                    # 单个片段就超长，硬切
                    for i in range(0, len(piece), chunk_size):
                        chunks.append(TextChunk(piece[i : i + chunk_size], index, block.page))
                        index += 1
                    buffer = ""
        if buffer.strip():
            chunks.append(TextChunk(buffer.strip(), index, block.page))
            index += 1

    return chunks
