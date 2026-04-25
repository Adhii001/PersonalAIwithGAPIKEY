"""
Response processor — runs after Claude returns a response.

Responsibilities:
  - Parse and clean the raw response text
  - Extract learnable insights and store them as memories
  - Trigger async summarization when conversation grows large
"""

import re
from sqlalchemy.ext.asyncio import AsyncSession

from backend.models import Message, ConversationSummary
from backend.services.memory_service import memory_service
from backend.services import claude as claude_service
from backend.config import get_settings
from sqlalchemy import select, func

settings = get_settings()

# Patterns that signal a user preference we should remember
_PREFERENCE_PATTERNS = [
    (r"i (?:always |usually |prefer to |like to )(.{10,80})", "preference"),
    (r"my (?:preferred|favourite|favorite) (.{5,60}) is (.{3,60})", "preference"),
    (r"i(?:'m| am) using (.{3,60}) for (.{5,80})", "tool"),
    (r"i(?:'m| am) a (.{5,60}) developer", "role"),
]


def clean_response(text: str) -> str:
    """Strip leading/trailing whitespace, normalize line endings."""
    return text.strip().replace("\r\n", "\n")


async def extract_and_store_insights(
    db: AsyncSession,
    conversation_id: str,
    user_input: str,
    assistant_response: str,
) -> None:
    """
    Look for learnable user preferences in the user's message
    and persist them into memory automatically.
    """
    combined = user_input.lower()
    for pattern, category in _PREFERENCE_PATTERNS:
        matches = re.findall(pattern, combined)
        for match in matches:
            if isinstance(match, tuple):
                key = " ".join(match[:1]).strip()[:100]
                value = " ".join(match).strip()[:500]
            else:
                key = match.strip()[:100]
                value = match.strip()[:500]
            if key:
                await memory_service.upsert(
                    db=db,
                    key=key,
                    value=value,
                    category=category,
                    importance=0.7,
                )


async def maybe_summarize(db: AsyncSession, conversation_id: str) -> None:
    """
    If the conversation has grown beyond 2x the recent window,
    generate a fresh summary and store it.
    """
    threshold = settings.recent_messages_limit * 2
    count_result = await db.execute(
        select(func.count(Message.id)).where(Message.conversation_id == conversation_id)
    )
    total = count_result.scalar_one()

    if total > 0 and total % threshold == 0:
        msg_result = await db.execute(
            select(Message)
            .where(Message.conversation_id == conversation_id)
            .order_by(Message.created_at.asc())
        )
        all_msgs = msg_result.scalars().all()
        history = [{"role": m.role, "content": m.content} for m in all_msgs]
        summary_text = await claude_service.summarize_conversation(history)

        summary = ConversationSummary(
            conversation_id=conversation_id,
            summary=summary_text,
        )
        db.add(summary)
