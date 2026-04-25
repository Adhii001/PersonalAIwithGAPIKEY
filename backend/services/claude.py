"""
Google Gemini API client with retry logic for rate limits.
"""

import asyncio
import google.generativeai as genai
from backend.config import get_settings

settings = get_settings()


def _make_model(system_instruction: str | None = None, model_name: str | None = None) -> genai.GenerativeModel:
    """Create a fresh model instance."""
    genai.configure(api_key=settings.gemini_api_key)
    return genai.GenerativeModel(
        model_name=model_name or settings.gemini_model,
        system_instruction=system_instruction,
    )


async def chat_completion(
    system_prompt: str,
    messages: list[dict],
    max_tokens: int | None = None,
    temperature: float | None = None,
    max_retries: int = 3,
    model_override: str | None = None,
) -> tuple[str, int]:
    """
    Call Gemini and return (response_text, input_token_count).
    Retries up to max_retries on rate limit (429) errors.
    """
    model = _make_model(system_instruction=system_prompt, model_name=model_override)

    generation_config = genai.types.GenerationConfig(
        max_output_tokens=max_tokens or settings.max_tokens,
        temperature=temperature or settings.temperature,
    )

    # Convert message history to Gemini format ("user" | "model")
    history = []
    for m in messages[:-1]:
        role = "model" if m["role"] == "assistant" else "user"
        history.append({"role": role, "parts": [m["content"]]})

    current_input = messages[-1]["content"] if messages else ""

    last_error = None
    for attempt in range(max_retries):
        try:
            chat = model.start_chat(history=history)
            response = await chat.send_message_async(
                current_input,
                generation_config=generation_config,
            )

            text = response.text
            try:
                input_tokens = response.usage_metadata.prompt_token_count
            except Exception:
                input_tokens = 0

            return text, input_tokens

        except Exception as e:
            last_error = e
            error_str = str(e).lower()
            # Retry on rate limit / quota errors
            if "429" in str(e) or "resource" in error_str or "quota" in error_str:
                wait = (attempt + 1) * 5  # 5s, 10s, 15s
                print(f"[Gemini] Rate limited, retrying in {wait}s (attempt {attempt + 1}/{max_retries})")
                await asyncio.sleep(wait)
                continue
            else:
                raise  # Non-retryable error

    # All retries exhausted
    raise last_error


async def summarize_conversation(messages: list[dict]) -> str:
    """Use Gemini to generate a concise summary of a conversation."""
    model = _make_model(
        system_instruction=(
            "Summarize the following conversation in 2-4 concise bullet points. "
            "Focus on decisions made, user preferences discovered, and key topics. "
            "Be terse."
        ),
    )

    conversation_text = "\n".join(
        f"{m['role'].upper()}: {m['content']}" for m in messages
    )

    response = await model.generate_content_async(
        conversation_text,
        generation_config=genai.types.GenerationConfig(
            max_output_tokens=512,
            temperature=0.3,
        ),
    )
    return response.text
