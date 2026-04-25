"""
Memory management routes.

GET    /api/memory               — list all memories
POST   /api/memory               — create or update a memory
DELETE /api/memory/{key}         — remove a memory by key
POST   /api/memory/search        — semantic search
"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from backend.database import get_db
from backend.services.memory_service import memory_service
from backend.models import Memory

router = APIRouter(prefix="/api/memory", tags=["memory"])


class MemoryIn(BaseModel):
    key: str = Field(..., max_length=255)
    value: str
    category: str = Field("general", max_length=100)
    importance: float = Field(0.5, ge=0.0, le=1.0)


class MemoryOut(BaseModel):
    id: str
    key: str
    value: str
    category: str
    importance: float


class SearchRequest(BaseModel):
    query: str
    top_k: int = Field(5, ge=1, le=20)


@router.get("", response_model=list[MemoryOut])
async def list_memories(db: AsyncSession = Depends(get_db)):
    return await memory_service.get_all(db)


@router.post("", response_model=MemoryOut, status_code=201)
async def upsert_memory(body: MemoryIn, db: AsyncSession = Depends(get_db)):
    mem = await memory_service.upsert(
        db=db,
        key=body.key,
        value=body.value,
        category=body.category,
        importance=body.importance,
    )
    return mem


@router.delete("/{key}", status_code=204)
async def delete_memory(key: str, db: AsyncSession = Depends(get_db)):
    deleted = await memory_service.delete_by_key(db, key)
    if not deleted:
        raise HTTPException(status_code=404, detail="Memory key not found")


@router.post("/search", response_model=list[dict])
async def search_memory(body: SearchRequest):
    results = await memory_service.semantic_search(body.query, top_k=body.top_k)
    return results
