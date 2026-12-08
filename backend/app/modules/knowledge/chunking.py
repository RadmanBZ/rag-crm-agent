"""Pure, dependency-free text chunking. Splits on paragraph, then sentence boundaries
(Latin + Arabic/Persian punctuation) and packs pieces into overlapping windows."""

import re

_SENTENCE_END = re.compile(r"(?<=[.!?\u061f\u06d4])\s+")
_PARAGRAPH = re.compile(r"\n\s*\n")


def normalize(text: str) -> str:
    text = text.replace("\r\n", "\n")
    text = re.sub(r"[ \t]+", " ", text)
    return re.sub(r"\n{3,}", "\n\n", text).strip()


def _pieces(text: str, size: int) -> list[str]:
    out: list[str] = []
    for para in _PARAGRAPH.split(text):
        para = para.strip()
        if not para:
            continue
        if len(para) <= size:
            out.append(para)
            continue
        for sent in _SENTENCE_END.split(para):
            sent = sent.strip()
            # Hard-wrap pathological sentences (tables, minified text) so no piece exceeds size.
            out.extend(sent[i : i + size] for i in range(0, len(sent), size) if sent)
    return out


def chunk_text(text: str, size: int = 1200, overlap: int = 200) -> list[str]:
    if overlap >= size:
        raise ValueError("overlap must be smaller than size")
    chunks: list[str] = []
    current = ""
    for piece in _pieces(normalize(text), size):
        candidate = f"{current}\n\n{piece}" if current else piece
        if len(candidate) <= size:
            current = candidate
            continue
        if current:
            chunks.append(current)
            tail = current[-overlap:] if overlap else ""
            # Start the overlap at a word boundary so chunks don't begin mid-word.
            tail = tail[tail.find(" ") + 1 :] if " " in tail else tail
            current = f"{tail}\n\n{piece}" if tail and len(tail) + len(piece) + 2 <= size else piece
        else:
            current = piece
    if current:
        chunks.append(current)
    return chunks
