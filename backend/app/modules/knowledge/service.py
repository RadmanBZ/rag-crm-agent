import uuid

from sqlalchemy import delete, select

from app.core.config import get_settings
from app.core.errors import DomainError, NotFound
from app.core.logging import log
from app.db.models import Chunk, Document
from app.db.session import tenant_session
from app.llm.ports import EmbeddingProvider
from app.modules.knowledge.chunking import chunk_text
from app.modules.knowledge.extract import extract_text
from app.modules.knowledge.schemas import DocumentOut, RetrievedChunk


async def create_document(tenant_id: uuid.UUID, title: str, mime: str) -> DocumentOut:
    async with tenant_session(tenant_id) as s:
        doc = Document(
            id=uuid.uuid4(),
            tenant_id=tenant_id,
            title=title[:300],
            mime_type=mime,
            status="pending",
            chunk_count=0,
        )
        s.add(doc)
        await s.flush()
        await s.refresh(doc)
        return DocumentOut.model_validate(doc)


async def ingest(
    tenant_id: uuid.UUID,
    document_id: uuid.UUID,
    data: bytes,
    mime: str,
    embedder: EmbeddingProvider,
) -> None:
    """Extract -> chunk -> embed -> store. Runs out of the request path; failures are
    recorded on the document instead of being lost."""
    cfg = get_settings()
    try:
        chunks = chunk_text(extract_text(data, mime), cfg.chunk_size_chars, cfg.chunk_overlap_chars)
        if not chunks:
            raise DomainError("No extractable text found in the file")
        vectors = await embedder.embed_documents(chunks)
        async with tenant_session(tenant_id) as s:
            s.add_all(
                Chunk(
                    tenant_id=tenant_id, document_id=document_id, ordinal=i, content=c, embedding=v
                )
                for i, (c, v) in enumerate(zip(chunks, vectors, strict=True))
            )
            doc = await s.get(Document, document_id)
            if doc is not None:
                doc.status, doc.chunk_count, doc.error = "ready", len(chunks), None
        log.info("document.ingested", document_id=str(document_id), chunks=len(chunks))
    except Exception as e:
        log.warning("document.ingest_failed", document_id=str(document_id), error=str(e))
        async with tenant_session(tenant_id) as s:
            doc = await s.get(Document, document_id)
            if doc is not None:
                doc.status = "failed"
                doc.error = e.message if isinstance(e, DomainError) else "Processing failed"


async def list_documents(tenant_id: uuid.UUID) -> list[DocumentOut]:
    async with tenant_session(tenant_id) as s:
        rows = await s.scalars(select(Document).order_by(Document.created_at.desc()))
        return [DocumentOut.model_validate(d) for d in rows]


async def delete_document(tenant_id: uuid.UUID, document_id: uuid.UUID) -> None:
    async with tenant_session(tenant_id) as s:
        res = await s.execute(delete(Document).where(Document.id == document_id))
        if res.rowcount == 0:  # type: ignore[attr-defined]
            raise NotFound("Document not found")


async def retrieve(
    tenant_id: uuid.UUID,
    query: str,
    embedder: EmbeddingProvider,
    top_k: int | None = None,
    min_score: float | None = None,
) -> list[RetrievedChunk]:
    cfg = get_settings()
    top_k = top_k or cfg.retrieval_top_k
    min_score = cfg.retrieval_min_score if min_score is None else min_score
    qv = await embedder.embed_query(query)
    distance = Chunk.embedding.cosine_distance(qv)
    async with tenant_session(tenant_id) as s:
        rows = await s.execute(
            select(
                Chunk.id,
                Chunk.document_id,
                Document.title,
                Chunk.content,
                (1 - distance).label("score"),
            )
            .join(Document, Document.id == Chunk.document_id)
            .order_by(distance)
            .limit(top_k)
        )
        return [
            RetrievedChunk(
                chunk_id=r[0],
                document_id=r[1],
                document_title=r[2],
                content=r[3],
                score=float(r[4]),
            )
            for r in rows
            if float(r[4]) >= min_score
        ]
