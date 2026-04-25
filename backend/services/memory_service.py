"""
Memory service — bridges SQLite (structured) and FAISS (semantic) stores.
"""

from sqlalchemy import select, delete
from sqlalchemy.ext.asyncio import AsyncSession

from backend.models import Memory
from backend.memory.vector_store import get_vector_store
from backend.config import get_settings

settings = get_settings()
vs = get_vector_store()


class MemoryService:

    # ------------------------------------------------------------------ #
    #  Write                                                               #
    # ------------------------------------------------------------------ #

    async def upsert(
        self,
        db: AsyncSession,
        key: str,
        value: str,
        category: str = "general",
        importance: float = 0.5,
    ) -> Memory:
        """Insert or update a memory fact."""
        result = await db.execute(select(Memory).where(Memory.key == key))
        existing = result.scalar_one_or_none()

        if existing:
            existing.value = value
            existing.category = category
            existing.importance = importance
            mem = existing
        else:
            mem = Memory(key=key, value=value, category=category, importance=importance)
            db.add(mem)

        await db.flush()
        await db.refresh(mem)

        # Sync to vector store
        vs.add(doc_id=mem.id, text=f"{key}: {value}", category=category)

        return mem

    async def delete_by_key(self, db: AsyncSession, key: str) -> bool:
        result = await db.execute(select(Memory).where(Memory.key == key))
        mem = result.scalar_one_or_none()
        if mem:
            vs.remove(mem.id)
            await db.execute(delete(Memory).where(Memory.key == key))
            return True
        return False

    # ------------------------------------------------------------------ #
    #  Read                                                                #
    # ------------------------------------------------------------------ #

    async def get_all(self, db: AsyncSession) -> list[Memory]:
        result = await db.execute(select(Memory).order_by(Memory.importance.desc()))
        return list(result.scalars().all())

    async def get_by_category(self, db: AsyncSession, category: str) -> list[Memory]:
        result = await db.execute(
            select(Memory)
            .where(Memory.category == category)
            .order_by(Memory.importance.desc())
        )
        return list(result.scalars().all())

    async def semantic_search(self, query: str, top_k: int | None = None) -> list[dict]:
        """Find semantically relevant memories using FAISS."""
        k = top_k or settings.memory_top_k
        return vs.search(query, top_k=k)

    async def format_for_context(self, query: str) -> str:
        """Return a formatted memory block ready to inject into the system prompt."""
        results = await self.semantic_search(query)
        if not results:
            return "No stored memories relevant to this query."

        lines = ["**Relevant User Facts & Preferences:**"]
        for r in results:
            lines.append(f"- {r['text']}")
        return "\n".join(lines)


memory_service = MemoryService()
