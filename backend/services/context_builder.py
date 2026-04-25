"""
Context Builder — assembles the full prompt payload sent to Claude.

Order of injection:
  1. System prompt (from file) with memory + summary placeholders filled
  2. Recent N messages from DB
  3. Current user input (appended last)
"""

from pathlib import Path
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.models import Message, ConversationSummary
from backend.services.memory_service import memory_service
from backend.config import get_settings

settings = get_settings()

_PROMPT_PATH = Path(__file__).parent.parent / "prompts" / "system_prompt.md"


def _load_system_prompt() -> str:
    return _PROMPT_PATH.read_text(encoding="utf-8")


async def build_context(
    db: AsyncSession,
    conversation_id: str,
    user_input: str,
) -> tuple[str, list[dict]]:
    """
    Returns:
        system_prompt (str): fully assembled system prompt
        messages (list[dict]): message history + current user turn
    """
    # 1. Fetch relevant memory
    memory_block = await memory_service.format_for_context(user_input)

    # 2. Fetch most recent conversation summary (if any)
    summary_result = await db.execute(
        select(ConversationSummary)
        .where(ConversationSummary.conversation_id == conversation_id)
        .order_by(ConversationSummary.created_at.desc())
        .limit(1)
    )
    summary_row = summary_result.scalar_one_or_none()
    conversation_summary = summary_row.summary if summary_row else "No prior summary."

    # 3. Build system prompt
    raw_prompt = _load_system_prompt()
    system_prompt = raw_prompt.replace("{memory_context}", memory_block).replace(
        "{conversation_summary}", conversation_summary
    )

    # 4. Fetch recent messages
    msg_result = await db.execute(
        select(Message)
        .where(Message.conversation_id == conversation_id)
        .order_by(Message.created_at.desc())
        .limit(settings.recent_messages_limit)
    )
    recent_msgs = list(reversed(msg_result.scalars().all()))

    messages: list[dict] = [
        {"role": m.role, "content": m.content} for m in recent_msgs
    ]

    # 5. Append current user turn
    messages.append({"role": "user", "content": user_input})

    return system_prompt, messages
