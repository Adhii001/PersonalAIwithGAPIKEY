import { useState, useEffect, useCallback } from 'react'
import Sidebar from './components/Sidebar'
import ChatWindow from './components/ChatWindow'
import InputBar from './components/InputBar'
import ToastContainer, { showToast } from './components/ToastContainer'
import SettingsModal from './components/SettingsModal'
import useSettings from './hooks/useSettings'
import { sendMessage, fetchConversations, fetchMessages, deleteConversation } from './api'

const AVAILABLE_MODELS = [
  { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash' },
  { id: 'gemini-2.5-flash-lite', name: 'Gemini 2.5 Flash Lite' },
  { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro' },
  { id: 'gemini-2.0-flash', name: 'Gemini 2.0 Flash' },
  { id: 'gemini-2.0-flash-lite', name: 'Gemini 2.0 Flash Lite' },
]

export default function App() {
  const [conversations, setConversations] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const [model, setModel] = useState('gemini-2.5-flash-lite')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)

  const { settings, updateSetting, resetSettings } = useSettings()

  const isNewChat = messages.length === 0 && !isLoading

  // Load conversations on mount + fetch health for model name
  useEffect(() => {
    loadConversations()
    fetch('/api/health')
      .then((r) => r.ok ? r.json() : null)
      .then((d) => d?.model && setModel(d.model))
      .catch(() => {})
  }, [])

  // Show toast on error
  useEffect(() => {
    if (error) {
      showToast(error, 'error')
      const t = setTimeout(() => setError(null), 8000)
      return () => clearTimeout(t)
    }
  }, [error])

  const loadConversations = async () => {
    try {
      const data = await fetchConversations()
      setConversations(data)
    } catch {
      // silently ignore — backend might not be ready
    }
  }

  const loadMessages = useCallback(async (convId) => {
    try {
      const data = await fetchMessages(convId)
      setMessages(data)
    } catch (e) {
      setError(e.message)
    }
  }, [])

  const handleSelectConversation = (id) => {
    setActiveId(id)
    setError(null)
    loadMessages(id)
  }

  const handleNewChat = () => {
    setActiveId(null)
    setMessages([])
    setError(null)
    setInput('')
  }

  const handleDelete = async (id) => {
    try {
      await deleteConversation(id)
      setConversations((prev) => prev.filter((c) => c.id !== id))
      if (activeId === id) handleNewChat()
      showToast('Conversation deleted', 'success', 3000)
    } catch (e) {
      setError(e.message)
    }
  }

  const handleSend = async (text) => {
    const userText = (text || input).trim()
    if (!userText || isLoading) return

    setInput('')
    setError(null)

    const tempUserMsg = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: userText,
      created_at: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, tempUserMsg])
    setIsLoading(true)

    try {
      const data = await sendMessage(userText, activeId, model)

      if (!activeId) {
        setActiveId(data.conversation_id)
        await loadConversations()
      }

      setMessages((prev) => [
        ...prev,
        {
          id: data.message_id,
          role: 'assistant',
          content: data.response,
          created_at: new Date().toISOString(),
        },
      ])
    } catch (e) {
      setError(e.message)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSuggestionClick = (text) => {
    setInput(text)
    setTimeout(() => handleSend(text), 150)
  }

  const activeTitle = conversations.find((c) => c.id === activeId)?.title || 'New Chat'

  return (
    <div className="app-shell">
      <ToastContainer />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdate={updateSetting}
        onReset={resetSettings}
      />

      <Sidebar
        conversations={conversations}
        activeId={activeId}
        onSelect={handleSelectConversation}
        onNew={handleNewChat}
        onDelete={handleDelete}
        model={model}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((p) => !p)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className={`chat-area ${sidebarCollapsed ? 'expanded' : ''}`}>
        <header className="chat-header">
          <div className="chat-header-left">
            <div className="header-status-dot" />
            <div className="chat-header-title">{activeTitle}</div>
          </div>
          <div className="chat-header-right">
            {messages.length > 0 && (
              <div className="chat-header-count">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
                {messages.length} messages
              </div>
            )}
            {!messages.length && (
              <div className="chat-header-sub">Start a conversation</div>
            )}
          </div>
        </header>

        <ChatWindow
          messages={messages}
          isLoading={isLoading}
          error={error}
          onSuggestionClick={handleSuggestionClick}
          showParticles={settings.showParticles}
          // Pass input props for WelcomeScreen centered input
          inputValue={input}
          onInputChange={setInput}
          onSend={(text) => handleSend(text)}
          model={model}
          onModelChange={setModel}
          sendOnEnter={settings.sendOnEnter}
          availableModels={AVAILABLE_MODELS}
        />

        {/* Bottom InputBar — ONLY shown when there are messages (chatting) */}
        {!isNewChat && (
          <InputBar
            value={input}
            onChange={setInput}
            onSend={(text) => handleSend(text)}
            isLoading={isLoading}
            model={model}
            onModelChange={setModel}
            sendOnEnter={settings.sendOnEnter}
          />
        )}
      </main>
    </div>
  )
}
