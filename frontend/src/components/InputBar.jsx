import { useRef, useEffect, useState, useCallback } from 'react'
import useSpeechToText from '../hooks/useSpeechToText'

const AVAILABLE_MODELS = [
  { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash' },
  { id: 'gemini-2.5-flash-lite', name: 'Gemini 2.5 Flash Lite' },
  { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro' },
  { id: 'gemini-2.0-flash', name: 'Gemini 2.0 Flash' },
  { id: 'gemini-2.0-flash-lite', name: 'Gemini 2.0 Flash Lite' },
]

const MAX_CHARS = 4000

export default function InputBar({ value, onChange, onSend, isLoading, model, onModelChange, sendOnEnter = true }) {
  const textareaRef = useRef(null)
  const [ripple, setRipple] = useState(null)
  const prevTranscriptRef = useRef('')
  const [pendingSend, setPendingSend] = useState(null)

  // ─── Auto-send callback (called by hook after silence) ──────────
  const handleAutoSend = useCallback((finalTranscript) => {
    setPendingSend(finalTranscript)
  }, [])

  // Process pending auto-send
  useEffect(() => {
    if (pendingSend) {
      const textToSend = pendingSend;
      setPendingSend(null);
      if (!isLoading && textToSend.trim()) {
        onSend(textToSend)
      }
    }
  }, [pendingSend, isLoading, onSend])

  // ─── Voice input via reusable hook ───────────────────────────────
  const {
    isListening,
    transcript,
    interimText,
    isSupported,
    error: voiceError,
    status: voiceStatus,
    startListening,
    stopListening,
    resetTranscript,
  } = useSpeechToText({
    silenceTimeout: 2500,    // 2.5s silence after speech → auto-send
    noSpeechTimeout: 8000,   // 8s no speech at all → timeout + close
    lang: 'en-US',
    onAutoSend: handleAutoSend,
  })

  // Merge transcript into controlled input state (delta approach)
  useEffect(() => {
    if (!isListening && !voiceStatus) return

    const fullVoice = transcript + (interimText ? (transcript ? ' ' : '') + interimText : '')
    if (!fullVoice) return

    const prev = prevTranscriptRef.current
    if (fullVoice !== prev) {
      const baseInput = value.endsWith(prev) && prev
        ? value.slice(0, value.length - prev.length)
        : (prev ? value : value + (value && !value.endsWith(' ') ? ' ' : ''))

      onChange(baseInput + fullVoice)
      prevTranscriptRef.current = fullVoice
    }
  }, [transcript, interimText, isListening, voiceStatus])

  // Reset tracking when listening stops
  useEffect(() => {
    if (!isListening) {
      prevTranscriptRef.current = ''
    }
  }, [isListening])

  const toggleVoice = useCallback(() => {
    if (isListening) {
      stopListening()
    } else {
      prevTranscriptRef.current = ''
      resetTranscript()
      startListening()
    }
  }, [isListening, startListening, stopListening, resetTranscript])

  // ─── Keyboard shortcut: Ctrl+M to toggle mic ────────────────────
  useEffect(() => {
    const handleGlobalKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'm') {
        e.preventDefault()
        toggleVoice()
      }
    }
    window.addEventListener('keydown', handleGlobalKey)
    return () => window.removeEventListener('keydown', handleGlobalKey)
  }, [toggleVoice])

  // ─── Auto-resize textarea ───────────────────────────────────────
  useEffect(() => {
    const ta = textareaRef.current
    if (!ta) return
    ta.style.height = 'auto'
    ta.style.height = Math.min(ta.scrollHeight, 200) + 'px'
  }, [value])

  const handleKeyDown = (e) => {
    if (sendOnEnter && e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (!isLoading && value.trim()) {
        if (isListening) stopListening()
        onSend()
      }
    } else if (!sendOnEnter && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      if (!isLoading && value.trim()) {
        if (isListening) stopListening()
        onSend()
      }
    }
  }

  const handleSendClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    setRipple({ x, y, id: Date.now() })
    setTimeout(() => setRipple(null), 600)
    if (isListening) stopListening()
    onSend()
  }

  const charCount = value.length
  const showCharCount = charCount > 100

  // Voice status text
  const getVoiceBannerText = () => {
    if (voiceStatus === 'timeout') return 'No speech detected'
    if (voiceStatus === 'processing') return 'Sending in a moment...'
    return 'Listening...'
  }

  const showVoiceBanner = isListening || voiceStatus === 'timeout' || voiceStatus === 'processing'

  return (
    <div className="input-area">
      {/* Voice status banner */}
      {showVoiceBanner && (
        <div className={`voice-listening-banner ${voiceStatus === 'timeout' ? 'timeout' : ''} ${voiceStatus === 'processing' ? 'processing' : ''}`}>
          <div className="voice-waveform">
            {voiceStatus === 'timeout' ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="8" y1="12" x2="16" y2="12" />
              </svg>
            ) : voiceStatus === 'processing' ? (
              <div className="voice-send-dots">
                <span className="send-dot" />
                <span className="send-dot" />
                <span className="send-dot" />
              </div>
            ) : (
              <>
                <span className="wave-bar" />
                <span className="wave-bar" />
                <span className="wave-bar" />
                <span className="wave-bar" />
                <span className="wave-bar" />
              </>
            )}
          </div>
          <span className="voice-listening-text">{getVoiceBannerText()}</span>
          {isListening && (
            <button className="voice-stop-btn" onClick={stopListening} type="button">
              Stop
            </button>
          )}
        </div>
      )}

      {/* Voice error banner */}
      {voiceError && !isListening && !voiceStatus && (
        <div className="voice-error-banner">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          {voiceError}
        </div>
      )}

      {/* Toolbar */}
      <div className="input-toolbar">
        <div className="model-selector">
          <svg className="model-selector-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="4" y="4" width="16" height="16" rx="2" ry="2" />
            <rect x="9" y="9" width="6" height="6" />
            <line x1="9" y1="1" x2="9" y2="4" />
            <line x1="15" y1="1" x2="15" y2="4" />
            <line x1="9" y1="20" x2="9" y2="23" />
            <line x1="15" y1="20" x2="15" y2="23" />
            <line x1="20" y1="9" x2="23" y2="9" />
            <line x1="20" y1="14" x2="23" y2="14" />
            <line x1="1" y1="9" x2="4" y2="9" />
            <line x1="1" y1="14" x2="4" y2="14" />
          </svg>
          <select
            id="model-select"
            className="model-select"
            value={model}
            onChange={(e) => onModelChange(e.target.value)}
          >
            {AVAILABLE_MODELS.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>

        <button
          id="voice-btn"
          className={`voice-btn ${isListening ? 'recording' : ''} ${!isSupported ? 'unsupported' : ''}`}
          onClick={isSupported ? toggleVoice : undefined}
          title={
            !isSupported
              ? 'Voice not supported in this browser'
              : isListening
                ? 'Stop recording (Ctrl+M)'
                : 'Voice input (Ctrl+M)'
          }
          type="button"
          disabled={!isSupported}
        >
          {isListening ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="6" width="12" height="12" rx="2" />
            </svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" y1="19" x2="12" y2="23" />
              <line x1="8" y1="23" x2="16" y2="23" />
            </svg>
          )}
        </button>

        <span className="toolbar-spacer" />

        {showCharCount && (
          <span className={`char-count ${charCount > MAX_CHARS * 0.9 ? 'warning' : ''}`}>
            {charCount.toLocaleString()} / {MAX_CHARS.toLocaleString()}
          </span>
        )}

        <span className="toolbar-hint">
          <kbd>Enter</kbd> send · <kbd>Shift+Enter</kbd> newline
        </span>
      </div>

      {/* RGB animated input container */}
      <div className={`input-outer ${isLoading ? 'is-loading' : ''} ${isListening ? 'is-listening' : ''}`}>
        <div className="input-wrapper">
          <button
            className="attach-btn"
            title="Attach file (coming soon)"
            type="button"
            disabled
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
            </svg>
          </button>

          <textarea
            id="chat-input"
            ref={textareaRef}
            className={`chat-textarea ${isListening ? 'voice-active' : ''}`}
            rows={1}
            placeholder={isListening ? 'Speak now...' : 'Ask me anything...'}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
            autoFocus
          />

          <button
            id="send-btn"
            className="send-btn"
            onClick={handleSendClick}
            disabled={isLoading || !value.trim()}
            title="Send message"
          >
            {ripple && (
              <span
                className="btn-ripple"
                style={{ left: ripple.x, top: ripple.y }}
                key={ripple.id}
              />
            )}
            {isLoading ? (
              <div className="send-spinner" />
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="19" x2="12" y2="5" />
                <polyline points="5 12 12 5 19 12" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
