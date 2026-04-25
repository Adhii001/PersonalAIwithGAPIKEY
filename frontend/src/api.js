// api.js — thin wrapper around the FastAPI backend

const BASE = '/api'

export async function sendMessage(message, conversationId = null, model = null) {
  const body = { message, conversation_id: conversationId }
  if (model) body.model = model

  const res = await fetch(`${BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    let detail = `API error ${res.status}`
    try {
      const err = await res.json()
      detail = err.detail || detail
    } catch {}
    throw new Error(detail)
  }
  return res.json()
}

export async function fetchConversations() {
  const res = await fetch(`${BASE}/conversations`)
  if (!res.ok) throw new Error('Failed to fetch conversations')
  return res.json()
}

export async function fetchMessages(conversationId) {
  const res = await fetch(`${BASE}/conversations/${conversationId}/messages`)
  if (!res.ok) throw new Error('Failed to fetch messages')
  return res.json()
}

export async function deleteConversation(conversationId) {
  const res = await fetch(`${BASE}/conversations/${conversationId}`, { method: 'DELETE' })
  if (!res.ok) throw new Error('Failed to delete conversation')
}
