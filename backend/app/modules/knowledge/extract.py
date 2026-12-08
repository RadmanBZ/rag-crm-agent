import io

from pypdf import PdfReader

from app.core.errors import DomainError

SUPPORTED = {"text/plain", "text/markdown", "application/pdf"}


class UnsupportedFile(DomainError):
    status_code = 415
    code = "unsupported_media_type"


def guess_mime(filename: str, declared: str | None) -> str:
    name = filename.lower()
    if name.endswith(".pdf"):
        return "application/pdf"
    if name.endswith((".md", ".markdown")):
        return "text/markdown"
    if name.endswith(".txt"):
        return "text/plain"
    return declared or "application/octet-stream"


def extract_text(data: bytes, mime: str) -> str:
    if mime not in SUPPORTED:
        raise UnsupportedFile(f"Unsupported file type: {mime}. Use PDF, Markdown or plain text.")
    if mime == "application/pdf":
        reader = PdfReader(io.BytesIO(data))
        return "\n\n".join(page.extract_text() or "" for page in reader.pages)
    return data.decode("utf-8", errors="replace")
