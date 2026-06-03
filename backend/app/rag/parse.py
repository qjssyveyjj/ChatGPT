from pathlib import Path


class ParsedBlock:
    """解析后的文本块（保留来源页码）。"""

    def __init__(self, text: str, page: int | None = None):
        self.text = text
        self.page = page


def parse_document(file_path: str, file_type: str) -> list[ParsedBlock]:
    """根据文件类型解析为带页码的文本块列表。"""
    ext = file_type.lower().lstrip(".")
    if ext == "pdf":
        return _parse_pdf(file_path)
    if ext in ("docx", "doc"):
        return _parse_docx(file_path)
    if ext in ("txt", "md", "markdown"):
        return _parse_text(file_path)
    raise ValueError(f"不支持的文件类型: {file_type}")


def _parse_pdf(file_path: str) -> list[ParsedBlock]:
    from pypdf import PdfReader

    reader = PdfReader(file_path)
    blocks: list[ParsedBlock] = []
    for i, page in enumerate(reader.pages):
        text = (page.extract_text() or "").strip()
        if text:
            blocks.append(ParsedBlock(text=text, page=i + 1))
    return blocks


def _parse_docx(file_path: str) -> list[ParsedBlock]:
    from docx import Document as DocxDocument

    doc = DocxDocument(file_path)
    text = "\n".join(p.text for p in doc.paragraphs if p.text.strip())
    return [ParsedBlock(text=text, page=None)] if text.strip() else []


def _parse_text(file_path: str) -> list[ParsedBlock]:
    text = Path(file_path).read_text(encoding="utf-8", errors="ignore")
    return [ParsedBlock(text=text, page=None)] if text.strip() else []
