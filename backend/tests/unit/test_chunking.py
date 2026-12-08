import itertools

import pytest

from app.modules.knowledge.chunking import chunk_text, normalize


def test_short_text_is_single_chunk() -> None:
    assert chunk_text("Hello world.", size=100, overlap=10) == ["Hello world."]


def test_chunks_respect_size_limit() -> None:
    text = "\n\n".join(f"Paragraph {i}. " + "word " * 60 for i in range(20))
    chunks = chunk_text(text, size=400, overlap=80)
    assert len(chunks) > 1
    assert all(len(c) <= 400 for c in chunks)


def test_consecutive_chunks_overlap() -> None:
    text = " ".join(f"Sentence number {i} is here." for i in range(200))
    chunks = chunk_text(text, size=300, overlap=100)
    for a, b in itertools.pairwise(chunks):
        assert a[-40:].split()[-1] in b


def test_splits_persian_and_arabic_sentences() -> None:
    fa = "ارسال رایگان است؟ " * 40 + "بله، برای سفارش‌های بالای ده ریال."
    chunks = chunk_text(fa, size=200, overlap=20)
    assert all(len(c) <= 200 for c in chunks)
    assert "ده ریال" in chunks[-1]


def test_pathological_long_token_is_hard_wrapped() -> None:
    chunks = chunk_text("x" * 1000, size=300, overlap=50)
    assert all(len(c) <= 300 for c in chunks)
    assert "".join(chunks).count("x") >= 1000


def test_overlap_must_be_smaller_than_size() -> None:
    with pytest.raises(ValueError):
        chunk_text("abc", size=10, overlap=10)


def test_normalize_collapses_whitespace() -> None:
    assert normalize("a  \t b\r\n\n\n\n c") == "a b\n\n c"
