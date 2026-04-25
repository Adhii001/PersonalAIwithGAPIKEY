import { useState, useRef, useEffect, useCallback } from 'react'

/**
 * useSpeechToText — reusable hook for Web Speech API
 *
 * Smart behavior:
 *   1. After user speaks and goes silent for `silenceTimeout` ms → auto-stop + call onAutoSend
 *   2. If no speech detected at all for `noSpeechTimeout` ms → show message + auto-close
 *   3. Continuous mode restarts during active speech, but respects silence/timeout
 *
 * Options:
 *   lang             — BCP-47 language tag (default 'en-US')
 *   silenceTimeout   — ms of silence after speech before auto-send (default 2500)
 *   noSpeechTimeout  — ms with no speech at all before auto-close (default 8000)
 *   onAutoSend       — callback when silence timer fires (receives transcript)
 *   onTimeout        — callback when no speech detected at all
 *   onError          — callback with (errorMsg) on error
 */

const SpeechRecognitionAPI =
  typeof window !== 'undefined'
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null

export default function useSpeechToText({
  lang = 'en-US',
  silenceTimeout = 2500,
  noSpeechTimeout = 8000,
  onAutoSend,
  onTimeout,
  onError,
} = {}) {
  const [isListening, setIsListening] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [interimText, setInterimText] = useState('')
  const [error, setError] = useState(null)
  const [status, setStatus] = useState(null) // 'listening' | 'processing' | 'timeout' | null

  const recognitionRef = useRef(null)
  const transcriptRef = useRef('')
  const isStoppingRef = useRef(false)
  const hasSpeechRef = useRef(false)         // did user speak at all?
  const silenceTimerRef = useRef(null)       // fires after silence post-speech
  const noSpeechTimerRef = useRef(null)      // fires if no speech at all
  const isSupported = !!SpeechRecognitionAPI

  // ─── Timer cleanup helper ───────────────────────────────────────
  const clearAllTimers = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current)
      silenceTimerRef.current = null
    }
    if (noSpeechTimerRef.current) {
      clearTimeout(noSpeechTimerRef.current)
      noSpeechTimerRef.current = null
    }
  }, [])

  // ─── Full stop (used by silence timer, no-speech timer, and manual stop) ──
  const fullStop = useCallback(() => {
    isStoppingRef.current = true
    clearAllTimers()
    if (recognitionRef.current) {
      try { recognitionRef.current.stop() } catch {}
      recognitionRef.current = null
    }
    setIsListening(false)
    setInterimText('')
  }, [clearAllTimers])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearAllTimers()
      if (recognitionRef.current) {
        isStoppingRef.current = true
        try { recognitionRef.current.abort() } catch {}
        recognitionRef.current = null
      }
    }
  }, [clearAllTimers])

  // ─── Start listening ────────────────────────────────────────────
  const startListening = useCallback(() => {
    if (!SpeechRecognitionAPI) {
      const msg = 'Speech recognition is not supported in this browser. Try Chrome.'
      setError(msg)
      onError?.(msg)
      return
    }

    // Abort any existing session
    if (recognitionRef.current) {
      try { recognitionRef.current.abort() } catch {}
    }

    // Reset all state
    setError(null)
    setStatus('listening')
    transcriptRef.current = ''
    hasSpeechRef.current = false
    isStoppingRef.current = false
    setTranscript('')
    setInterimText('')
    clearAllTimers()

    const recognition = new SpeechRecognitionAPI()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = lang
    recognition.maxAlternatives = 1

    // ── No-speech timeout: if nothing detected, auto-close ──
    noSpeechTimerRef.current = setTimeout(() => {
      if (!hasSpeechRef.current) {
        setStatus('timeout')
        onTimeout?.()
        // Show "No speech detected" for 2 seconds, then close
        setTimeout(() => {
          fullStop()
          setStatus(null)
        }, 2000)
      }
    }, noSpeechTimeout)

    recognition.onresult = (event) => {
      let finalText = ''
      let interim = ''

      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i]
        if (result.isFinal) {
          finalText += result[0].transcript
        } else {
          interim += result[0].transcript
        }
      }

      // Mark that user has spoken — cancel the no-speech timeout
      if (finalText || interim) {
        if (!hasSpeechRef.current) {
          hasSpeechRef.current = true
          if (noSpeechTimerRef.current) {
            clearTimeout(noSpeechTimerRef.current)
            noSpeechTimerRef.current = null
          }
        }
      }

      if (finalText) {
        const accumulated = transcriptRef.current + (transcriptRef.current ? ' ' : '') + finalText
        transcriptRef.current = accumulated
        setTranscript(accumulated)
      }

      setInterimText(interim)

      // ── Silence timer: wait for more speech, then auto-send ──
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current)
      }
      
      // We set processing state if there's any speech detected
      setStatus('processing')
      
      silenceTimerRef.current = setTimeout(() => {
        // Silence detected after speech — auto-send
        // Combine final transcript with any lingering interim text
        const currentTranscript = transcriptRef.current;
        const finalPayload = currentTranscript + (interim ? (currentTranscript ? ' ' : '') + interim : '');
        const trimmedPayload = finalPayload.trim();
        
        if (trimmedPayload) {
          // If we had interim text that never finalized, finalize it manually
          if (interim) {
            transcriptRef.current = finalPayload;
            setTranscript(finalPayload);
            setInterimText('');
          }
          fullStop()
          setStatus(null)
          onAutoSend?.(trimmedPayload)
        }
      }, silenceTimeout)
    }

    recognition.onerror = (event) => {
      if (event.error === 'aborted') return

      if (event.error === 'no-speech') {
        // Let the noSpeechTimer handle this gracefully
        return
      }

      let msg = 'Speech recognition error'
      switch (event.error) {
        case 'not-allowed':
          msg = 'Microphone access was denied. Please allow microphone permissions.'
          break
        case 'network':
          msg = 'Network error during speech recognition.'
          break
        case 'audio-capture':
          msg = 'No microphone found. Please connect a microphone.'
          break
        case 'service-not-allowed':
          msg = 'Speech recognition service is not allowed.'
          break
        default:
          msg = `Speech error: ${event.error}`
      }

      clearAllTimers()
      setError(msg)
      onError?.(msg)
      setIsListening(false)
      setStatus(null)
    }

    recognition.onend = () => {
      // If user manually stopped, don't restart
      if (isStoppingRef.current) {
        setIsListening(false)
        setInterimText('')
        setStatus(null)
        return
      }

      // Auto-restart ONLY if actively listening (no silence timer pending)
      // and user has been speaking (interim results flowing)
      if (!silenceTimerRef.current || !hasSpeechRef.current) {
        try {
          recognition.start()
          return
        } catch {
          // Fall through to stopped
        }
      }

      // If silence timer is pending, let it fire naturally
      // Don't restart — we're waiting for the silence timeout
    }

    recognition.onstart = () => {
      isStoppingRef.current = false
      setIsListening(true)
    }

    recognitionRef.current = recognition

    try {
      recognition.start()
    } catch {
      const msg = 'Failed to start speech recognition.'
      setError(msg)
      onError?.(msg)
      setStatus(null)
    }
  }, [lang, silenceTimeout, noSpeechTimeout, onAutoSend, onTimeout, onError, fullStop, clearAllTimers])

  // ─── Manual stop ────────────────────────────────────────────────
  const stopListening = useCallback(() => {
    fullStop()
    setStatus(null)
  }, [fullStop])

  const resetTranscript = useCallback(() => {
    transcriptRef.current = ''
    setTranscript('')
    setInterimText('')
  }, [])

  return {
    isListening,
    transcript,
    interimText,
    isSupported,
    error,
    status,       // 'listening' | 'processing' | 'timeout' | null
    startListening,
    stopListening,
    resetTranscript,
  }
}
