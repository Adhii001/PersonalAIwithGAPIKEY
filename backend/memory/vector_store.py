"""
FAISS-based vector store for semantic memory retrieval.
Embeddings are generated via sentence-transformers (local, no API call).
The index is persisted on disk and reloaded on startup.
"""

import json
import os
from pathlib import Path

import faiss
import numpy as np
from sentence_transformers import SentenceTransformer

from backend.config import get_settings

settings = get_settings()


class VectorStore:
    def __init__(self):
        self.model = SentenceTransformer(settings.embedding_model)
        self.dim = self.model.get_sentence_embedding_dimension()
        self.index_path = Path(settings.faiss_index_path)
        self.meta_path = self.index_path.with_suffix(".meta.json")

        # metadata is a list of {"id": str, "text": str, "category": str}
        self.metadata: list[dict] = []
        self.index: faiss.IndexFlatL2 = faiss.IndexFlatL2(self.dim)

        self._load()

    # ------------------------------------------------------------------ #
    #  Public API                                                          #
    # ------------------------------------------------------------------ #

    def add(self, doc_id: str, text: str, category: str = "general") -> None:
        """Embed and insert a document. Replaces existing entry with same id."""
        self._remove_by_id(doc_id)

        embedding = self._embed([text])
        self.index.add(embedding)
        self.metadata.append({"id": doc_id, "text": text, "category": category})
        self._save()

    def search(self, query: str, top_k: int = 5) -> list[dict]:
        """Return top-k semantically similar documents."""
        if self.index.ntotal == 0:
            return []

        embedding = self._embed([query])
        k = min(top_k, self.index.ntotal)
        distances, indices = self.index.search(embedding, k)

        results = []
        for dist, idx in zip(distances[0], indices[0]):
            if idx < len(self.metadata):
                results.append({**self.metadata[idx], "score": float(dist)})
        return results

    def remove(self, doc_id: str) -> bool:
        """Remove a document by id (rebuilds index — acceptable for small stores)."""
        before = len(self.metadata)
        self._remove_by_id(doc_id)
        if len(self.metadata) < before:
            self._rebuild_index()
            self._save()
            return True
        return False

    def clear(self) -> None:
        self.metadata = []
        self.index = faiss.IndexFlatL2(self.dim)
        self._save()

    # ------------------------------------------------------------------ #
    #  Internals                                                           #
    # ------------------------------------------------------------------ #

    def _embed(self, texts: list[str]) -> np.ndarray:
        vecs = self.model.encode(texts, convert_to_numpy=True, normalize_embeddings=True)
        return vecs.astype("float32")

    def _remove_by_id(self, doc_id: str) -> None:
        self.metadata = [m for m in self.metadata if m["id"] != doc_id]

    def _rebuild_index(self) -> None:
        self.index = faiss.IndexFlatL2(self.dim)
        if self.metadata:
            texts = [m["text"] for m in self.metadata]
            embeddings = self._embed(texts)
            self.index.add(embeddings)

    def _save(self) -> None:
        os.makedirs(self.index_path.parent, exist_ok=True)
        faiss.write_index(self.index, str(self.index_path))
        self.meta_path.write_text(json.dumps(self.metadata, indent=2))

    def _load(self) -> None:
        if self.index_path.exists() and self.meta_path.exists():
            self.index = faiss.read_index(str(self.index_path))
            self.metadata = json.loads(self.meta_path.read_text())


# Singleton — loaded once at import time
_store: VectorStore | None = None


def get_vector_store() -> VectorStore:
    global _store
    if _store is None:
        _store = VectorStore()
    return _store
