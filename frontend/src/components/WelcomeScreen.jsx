import { useState, useEffect, useRef, useCallback } from 'react'
import useSpeechToText from '../hooks/useSpeechToText'

const SKILL_PILLS = [
  { icon: '💻', label: 'Code' },
  { icon: '📚', label: 'Learn' },
  { icon: '✍️', label: 'Write' },
  { icon: '🧠', label: 'Brainstorm' },
  { icon: '🔍', label: 'Research' },
  { icon: '✦', label: 'Surprise me', accent: true },
]

const SKILL_PROMPTS = {
  'Code': 'Help me write clean, efficient code for ',
  'Learn': 'Explain in simple terms how ',
  'Write': 'Help me write ',
  'Brainstorm': 'Brainstorm creative ideas for ',
  'Research': 'Research and summarize the latest on ',
  'Surprise me': 'Surprise me with something interesting and thought-provoking',
}

function useTypewriter(text, speed = 40, delay = 300) {
  const [displayed, setDisplayed] = useState('')
  const [done, setDone] = useState(false)

  useEffect(() => {
    setDisplayed('')
    setDone(false)
    let i = 0
    const timeout = setTimeout(() => {
      const interval = setInterval(() => {
        i++
        setDisplayed(text.slice(0, i))
        if (i >= text.length) {
          clearInterval(interval)
          setDone(true)
        }
      }, speed)
      return () => clearInterval(interval)
    }, delay)
    return () => clearTimeout(timeout)
  }, [text, speed, delay])

  return { displayed, done }
}

export default function WelcomeScreen({
  onSuggestionClick,
  inputValue,
  onInputChange,
  onSend,
  isLoading,
  model,
  onModelChange,
  sendOnEnter,
  availableModels,
}) {
  const { displayed: greeting, done: greetingDone } = useTypewriter(
    'How can I help you today?',
    30,
    500
  )
  const [inputReady, setInputReady] = useState(false)
  const [pillsReady, setPillsReady] = useState(false)
  const textareaRef = useRef(null)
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
    silenceTimeout: 2500,
    noSpeechTimeout: 8000,
    lang: 'en-US',
    onAutoSend: handleAutoSend,
  })

  // Merge transcript into input (delta approach)
  useEffect(() => {
    if (!isListening && !voiceStatus) return

    const fullVoice = transcript + (interimText ? (transcript ? ' ' : '') + interimText : '')
    if (!fullVoice) return

    const prev = prevTranscriptRef.current
    if (fullVoice !== prev) {
      const baseInput = inputValue.endsWith(prev) && prev
        ? inputValue.slice(0, inputValue.length - prev.length)
        : (prev ? inputValue : inputValue + (inputValue && !inputValue.endsWith(' ') ? ' ' : ''))

      onInputChange(baseInput + fullVoice)
      prevTranscriptRef.current = fullVoice
    }
  }, [transcript, interimText, isListening, voiceStatus])

  useEffect(() => {
    if (!isListening) prevTranscriptRef.current = ''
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

  // Ctrl+M shortcut
  useEffect(() => {
    const handleKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'm') {
        e.preventDefault()
        toggleVoice()
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [toggleVoice])

  useEffect(() => {
    if (greetingDone) {
      const t1 = setTimeout(() => setInputReady(true), 200)
      const t2 = setTimeout(() => setPillsReady(true), 500)
      return () => { clearTimeout(t1); clearTimeout(t2) }
    }
  }, [greetingDone])

  useEffect(() => {
    const ta = textareaRef.current
    if (!ta) return
    ta.style.height = 'auto'
    ta.style.height = Math.min(ta.scrollHeight, 160) + 'px'
  }, [inputValue])

  const handleKeyDown = (e) => {
    if (sendOnEnter && e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (!isLoading && inputValue?.trim()) {
        if (isListening) stopListening()
        onSend()
      }
    } else if (!sendOnEnter && e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      if (!isLoading && inputValue?.trim()) {
        if (isListening) stopListening()
        onSend()
      }
    }
  }

  const handlePillClick = (pill) => {
    const prompt = SKILL_PROMPTS[pill.label] || ''
    if (pill.label === 'Surprise me') {
      onSuggestionClick(prompt)
    } else {
      onInputChange(prompt)
      setTimeout(() => textareaRef.current?.focus(), 100)
    }
  }

  const getTimeGreeting = () => {
    const h = new Date().getHours()
    if (h < 12) return 'Good Morning'
    if (h < 17) return 'Good Afternoon'
    return 'Good Evening'
  }

  // Voice status text
  const getVoiceBannerText = () => {
    if (voiceStatus === 'timeout') return 'No speech detected'
    if (voiceStatus === 'processing') return 'Sending in a moment...'
    return 'Listening...'
  }

  const showVoiceBanner = isListening || voiceStatus === 'timeout' || voiceStatus === 'processing'

  return (
    <div className="welcome-screen">
      {/* Orbital logo */}
      <div className="welcome-logo-area">
        <div className="welcome-orbit">
          <div className="orbit-ring ring-1" />
          <div className="orbit-ring ring-2" />
          <div className="orbit-ring ring-3" />
          <div className="orbit-dot dot-1" />
          <div className="orbit-dot dot-2" />
          <div className="orbit-dot dot-3" />
          <div className="welcome-logo-core">✦</div>
        </div>
      </div>

      {/* Greeting */}
      <div className="welcome-greeting fade-in-up">
        <span className="welcome-time">{getTimeGreeting()}</span>
      </div>
      <h1 className="welcome-headline">
        {greeting}
        {!greetingDone && <span className="typewriter-cursor">|</span>}
      </h1>

      {/* Centered Claude-like input */}
      <div className={`welcome-input-area ${inputReady ? 'visible' : ''}`}>
        <div className={`welcome-input-container ${isLoading ? 'is-loading' : ''} ${isListening ? 'is-listening' : ''}`}>
          <div className="welcome-input-box">
            {/* Voice banner inside input */}
            {showVoiceBanner && (
              <div className={`welcome-voice-banner ${voiceStatus === 'timeout' ? 'timeout' : ''} ${voiceStatus === 'processing' ? 'processing' : ''}`}>
                <div className="voice-waveform">
                  {voiceStatus === 'timeout' ? (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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
              </div>
            )}
            <textarea
              ref={textareaRef}
              className={`welcome-textarea ${isListening ? 'voice-active' : ''}`}
              rows={1}
              placeholder={isListening ? 'Speak now...' : 'Type / for skills'}
              value={inputValue}
              onChange={(e) => onInputChange(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isLoading}
              autoFocus
            />
            <div className="welcome-input-footer">
              <button
                className="welcome-attach-btn"
                title="Attach file (coming soon)"
                type="button"
                disabled
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
              </button>
              <div className="welcome-input-controls">
                <select
                  className="welcome-model-select"
                  value={model}
                  onChange={(e) => onModelChange(e.target.value)}
                >
                  {(availableModels || []).map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
                <button
                  className={`welcome-voice-btn ${isListening ? 'recording' : ''} ${!isSupported ? 'unsupported' : ''}`}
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
              </div>
            </div>
          </div>
        </div>

        {/* Voice error */}
        {voiceError && !isListening && !voiceStatus && (
          <div className="voice-error-banner" style={{ marginTop: 8 }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            {voiceError}
          </div>
        )}

        {/* Skill pills */}
        <div className={`skill-pills ${pillsReady ? 'visible' : ''}`}>
          {SKILL_PILLS.map((pill, i) => (
            <button
              key={pill.label}
              className={`skill-pill ${pill.accent ? 'accent' : ''}`}
              style={{ '--pill-delay': `${i * 0.06}s` }}
              onClick={() => handlePillClick(pill)}
            >
              <span className="skill-pill-icon">{pill.icon}</span>
              {pill.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
