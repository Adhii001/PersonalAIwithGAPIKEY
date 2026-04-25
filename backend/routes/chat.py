"""
Chat route — the core of the application.

POST /api/chat
  - Creates conversation if needed
  - Builds context (memory + history + input)
  - Calls Claude
  - Persists messages
  - Triggers background insight extraction + summarization

GET  /api/conversations
GET  /api/conversations/{id}/messages
DELETE /api/conversations/{id}
"""

import uuid
import asyncio
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select, delete
from sqlalchemy.ext.asyncio import AsyncSession
from google.api_core.exceptions import ResourceExhausted, InvalidArgument, PermissionDenied

from backend.database import get_db
from backend.models import Conversation, Message
from backend.services.context_builder import build_context
from backend.services import claude as claude_service
from backend.services.response_processor import clean_response, extract_and_store_insights, maybe_summarize

router = APIRouter(prefix="/api", tags=["chat"])


# ------------------------------------------------------------------ #
#  Request / Response schemas                                          #
# ------------------------------------------------------------------ #

class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=32_000)
    conversation_id: str | None = Field(None, description="Omit to start a new conversation")
    model: str | None = Field(None, description="Override the default model")


class ChatResponse(BaseModel):
    conversation_id: str
    message_id: str
    response: str
    input_tokens: int


class ConversationOut(BaseModel):
    id: str
    title: str
    created_at: datetime
    updated_at: datetime


class MessageOut(BaseModel):
    id: str
    role: str
    content: str
    created_at: datetime


# ------------------------------------------------------------------ #
#  Routes                                                              #
# ------------------------------------------------------------------ #

@router.post("/chat", response_model=ChatResponse)
async def chat(body: ChatRequest, db: AsyncSession = Depends(get_db)):
    # 1. Resolve or create conversation
    if body.conversation_id:
        result = await db.execute(
            select(Conversation).where(Conversation.id == body.conversation_id)
        )
        conv = result.scalar_one_or_none()
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found")
    else:
        conv = Conversation(id=str(uuid.uuid4()), title=body.message[:60])
        db.add(conv)
        await db.flush()

    # 2. Build full context
    system_prompt, messages = await build_context(
        db=db,
        conversation_id=conv.id,
        user_input=body.message,
    )

    # 3. Call Gemini
    try:
        response_text, input_tokens = await claude_service.chat_completion(
            system_prompt=system_prompt,
            messages=messages,
            model_override=body.model,
        )
    except ResourceExhausted as e:
        raise HTTPException(
            status_code=429,
            detail="Gemini rate limit hit. Please wait a moment and try again. (Free tier: ~15 req/min)",
        )
    except InvalidArgument as e:
        raise HTTPException(status_code=400, detail=f"Invalid API key or request: {str(e)[:200]}")
    except PermissionDenied as e:
        raise HTTPException(status_code=403, detail="API key invalid or expired. Update GEMINI_API_KEY in .env")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gemini error: {str(e)[:300]}")

    response_text = clean_response(response_text)

    # 4. Persist user message
    user_msg = Message(
        conversation_id=conv.id,
        role="user",
        content=body.message,
    )
    db.add(user_msg)

    # 5. Persist assistant message
    assistant_msg = Message(
        id=str(uuid.uuid4()),
        conversation_id=conv.id,
        role="assistant",
        content=response_text,
        token_count=input_tokens,
    )
    db.add(assistant_msg)
    await db.flush()

    # 6. Background tasks (non-blocking)
    asyncio.create_task(
        extract_and_store_insights(db, conv.id, body.message, response_text)
    )
    asyncio.create_task(maybe_summarize(db, conv.id))

    return ChatResponse(
        conversation_id=conv.id,
        message_id=assistant_msg.id,
        response=response_text,
        input_tokens=input_tokens,
    )


@router.get("/conversations", response_model=list[ConversationOut])
async def list_conversations(db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Conversation).order_by(Conversation.updated_at.desc()).limit(50)
    )
    return result.scalars().all()


@router.get("/conversations/{conversation_id}/messages", response_model=list[MessageOut])
async def get_messages(conversation_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Message)
        .where(Message.conversation_id == conversation_id)
        .order_by(Message.created_at.asc())
    )
    return result.scalars().all()


@router.delete("/conversations/{conversation_id}", status_code=204)
async def delete_conversation(conversation_id: str, db: AsyncSession = Depends(get_db)):
    await db.execute(delete(Conversation).where(Conversation.id == conversation_id))
