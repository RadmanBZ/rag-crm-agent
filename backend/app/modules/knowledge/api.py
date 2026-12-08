import uuid
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, File, Response, UploadFile, status

from app.core.config import get_settings
from app.core.deps import CurrentPrincipal
from app.core.errors import DomainError
from app.llm.factory import get_embeddings
from app.llm.ports import EmbeddingProvider
from app.modules.knowledge import service
from app.modules.knowledge.extract import SUPPORTED, UnsupportedFile, guess_mime
from app.modules.knowledge.schemas import DocumentOut, RetrievedChunk

router = APIRouter(prefix="/knowledge", tags=["knowledge"])
Embedder = Annotated[EmbeddingProvider, Depends(get_embeddings)]


class FileTooLarge(DomainError):
    status_code = 413
    code = "file_too_large"


@router.post("/documents", status_code=status.HTTP_202_ACCEPTED)
async def upload(
    p: CurrentPrincipal,
    embedder: Embedder,
    tasks: BackgroundTasks,
    file: Annotated[UploadFile, File()],
) -> DocumentOut:
    mime = guess_mime(file.filename or "upload", file.content_type)
    if mime not in SUPPORTED:
        raise UnsupportedFile("Upload a PDF, Markdown or plain-text file")
    limit = get_settings().max_upload_bytes
    data = await file.read(limit + 1)
    if len(data) > limit:
        raise FileTooLarge(f"Max upload size is {limit // (1024 * 1024)} MB")
    doc = await service.create_document(p.tenant_id, file.filename or "Untitled", mime)
    tasks.add_task(service.ingest, p.tenant_id, doc.id, data, mime, embedder)
    return doc


@router.get("/documents")
async def list_documents(p: CurrentPrincipal) -> list[DocumentOut]:
    return await service.list_documents(p.tenant_id)


@router.delete("/documents/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(p: CurrentPrincipal, document_id: uuid.UUID) -> Response:
    await service.delete_document(p.tenant_id, document_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/search")
async def search(p: CurrentPrincipal, embedder: Embedder, q: str) -> list[RetrievedChunk]:
    """Debug/inspection endpoint: see exactly what the agent would retrieve."""
    return await service.retrieve(p.tenant_id, q, embedder)
