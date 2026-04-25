# Personal AI Assistant

A production-ready personal AI chat application powered by Claude, with persistent memory (FAISS + SQLite), context injection, and a premium React UI.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Python · FastAPI · SQLAlchemy |
| AI | Anthropic Claude (claude-sonnet-4-5) |
| Memory | SQLite + FAISS (sentence-transformers) |
| Frontend | React 18 · Vite 4 |

---

## Quick Setup

### 1. Clone & configure

```bash
cp .env.example .env
# Edit .env and add your ANTHROPIC_API_KEY
```

### 2. Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 3. Frontend

```bash
cd frontend
npm install
```

---

## Running Locally

**Terminal 1 — Backend:**
```bash
# From project root, with venv active
uvicorn backend.main:app --reload --port 8000
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm run dev
```

Open → http://localhost:5173

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/chat` | Send a message, get Claude response |
| `GET`  | `/api/conversations` | List recent conversations |
| `GET`  | `/api/conversations/{id}/messages` | Get conversation messages |
| `DELETE` | `/api/conversations/{id}` | Delete a conversation |
| `GET`  | `/api/memory` | List all stored memories |
| `POST` | `/api/memory` | Upsert a memory fact |
| `DELETE` | `/api/memory/{key}` | Delete a memory |
| `POST` | `/api/memory/search` | Semantic search over memories |
| `GET`  | `/health` | Health check + model info |

### Example: Chat request

```bash
curl -X POST http://localhost:8000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "What is the best way to structure a FastAPI project?"}'
```

### Example: Add a memory

```bash
curl -X POST http://localhost:8000/api/memory \
  -H "Content-Type: application/json" \
  -d '{"key": "preferred_language", "value": "Python", "category": "preference", "importance": 0.9}'
```

---

## Project Structure

```
Personal_AI/
├── backend/
│   ├── main.py                  # FastAPI app entry
│   ├── config.py                # Env settings (Pydantic)
│   ├── database.py              # SQLite async engine
│   ├── models.py                # ORM models
│   ├── routes/
│   │   ├── chat.py              # Chat + conversation routes
│   │   └── memory.py            # Memory CRUD routes
│   ├── services/
│   │   ├── claude.py            # Anthropic API client
│   │   ├── memory_service.py    # Memory bridge (SQL + FAISS)
│   │   ├── context_builder.py   # Full context assembler
│   │   └── response_processor.py # Clean + extract insights
│   ├── memory/
│   │   └── vector_store.py      # FAISS vector search
│   ├── prompts/
│   │   └── system_prompt.md     # Master system prompt
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.jsx              # Root component + state
│   │   ├── api.js               # API client
│   │   ├── index.css            # Design system
│   │   └── components/
│   │       ├── ChatWindow.jsx   # Messages + markdown render
│   │       ├── InputBar.jsx     # Auto-resize textarea
│   │       └── Sidebar.jsx      # Conversation list
│   ├── vite.config.js
│   └── package.json
├── .env.example
└── README.md
```

---

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `ANTHROPIC_API_KEY` | required | Your Claude API key |
| `CLAUDE_MODEL` | `claude-sonnet-4-5` | Model to use |
| `MAX_TOKENS` | `4096` | Max response tokens |
| `TEMPERATURE` | `1.0` | Sampling temperature |
| `MEMORY_TOP_K` | `5` | Memories to inject per request |
| `RECENT_MESSAGES_LIMIT` | `20` | History window size |
| `EMBEDDING_MODEL` | `all-MiniLM-L6-v2` | Local embedding model |

---

## Upgrading to PostgreSQL

Change `DB_URL` in `.env`:
```
DB_URL=postgresql+asyncpg://user:password@localhost/personal_ai
```
Add `asyncpg` to `requirements.txt`. No code changes needed — SQLAlchemy handles the rest.
