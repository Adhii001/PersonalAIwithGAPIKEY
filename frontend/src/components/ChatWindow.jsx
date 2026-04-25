import { useEffect, useRef, useState, useCallback } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { markdownComponents } from './CodeBlock'
import ParticleBackground from './ParticleBackground'
import WelcomeScreen from './WelcomeScreen'
import MessageActions from './MessageActions'
import ScrollToBottom from './ScrollToBottom'

const mdComponents = markdownComponents()

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function ThinkingBubble() {
  return (
    <div className="thinking-row">
      <div className="msg-avatar ai">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      </div>
      <div className="thinking-bubble">
        <div className="thinking-text">Thinking</div>
        <span className="dot" />
        <span className="dot" />
        <span className="dot" />
      </div>
    </div>
  )
}

function MessageBubble({ message, index }) {
  const isUser = message.role === 'user'
  return (
    <div
      className={`msg-row ${isUser ? 'user' : 'ai'}`}
      style={{ '--msg-index': index }}
    >
      <div className={`msg-avatar ${isUser ? 'user' : 'ai'}`}>
        {isUser ? (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
        )}
      </div>
      <div className="msg-content">
        <div className={`msg-bubble ${isUser ? 'user' : 'ai'}`}>
          {isUser ? (
            message.content
          ) : (
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={mdComponents}
            >
              {message.content}
            </ReactMarkdown>
          )}
        </div>
        <div className={`msg-meta ${isUser ? 'user' : 'ai'}`}>
          {message.created_at && (
            <span className="msg-time">{formatTime(message.created_at)}</span>
          )}
          <MessageActions content={message.content} />
        </div>
      </div>
    </div>
  )
}

export default function ChatWindow({
  messages,
  isLoading,
  error,
  onSuggestionClick,
  showParticles,
  // Welcome screen input props
  inputValue,
  onInputChange,
  onSend,
  model,
  onModelChange,
  sendOnEnter,
  availableModels,
}) {
  const containerRef = useRef(null)
  const bottomRef = useRef(null)
  const [showScrollBtn, setShowScrollBtn] = useState(false)

  const handleScroll = useCallback(() => {
    const el = containerRef.current
    if (!el) return
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    setShowScrollBtn(distFromBottom > 200)
  }, [])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    el.addEventListener('scroll', handleScroll)
    return () => el.removeEventListener('scroll', handleScroll)
  }, [handleScroll])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    if (distFromBottom < 300) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, isLoading])

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  // Welcome screen (no messages)
  if (messages.length === 0 && !isLoading) {
    return (
      <div className="messages-container welcome-active" ref={containerRef}>
        {showParticles && <ParticleBackground />}
        <WelcomeScreen
          onSuggestionClick={onSuggestionClick}
          inputValue={inputValue}
          onInputChange={onInputChange}
          onSend={onSend}
          isLoading={isLoading}
          model={model}
          onModelChange={onModelChange}
          sendOnEnter={sendOnEnter}
          availableModels={availableModels}
        />
      </div>
    )
  }

  // Chat messages view
  return (
    <div className="messages-container" id="messages-container" ref={containerRef}>
      {showParticles && <ParticleBackground />}
      {error && (
        <div className="error-toast">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          {error}
        </div>
      )}
      <div className="messages-list">
        {messages.map((msg, i) => (
          <MessageBubble key={msg.id || msg.tempId} message={msg} index={i} />
        ))}
        {isLoading && <ThinkingBubble />}
      </div>
      <div ref={bottomRef} />
      <ScrollToBottom visible={showScrollBtn} onClick={scrollToBottom} />
    </div>
  )
}
