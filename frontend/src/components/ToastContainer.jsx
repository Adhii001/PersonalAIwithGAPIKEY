import { useState, useEffect, useCallback, useRef } from 'react'

// Singleton event bus for toasts
const listeners = new Set()

export function showToast(message, type = 'error', duration = 6000) {
  const toast = { id: Date.now() + Math.random(), message, type, duration }
  listeners.forEach((fn) => fn(toast))
}

export default function ToastContainer() {
  const [toasts, setToasts] = useState([])
  const timersRef = useRef({})

  const addToast = useCallback((toast) => {
    setToasts((prev) => [...prev.slice(-4), toast]) // max 5
    timersRef.current[toast.id] = setTimeout(() => {
      removeToast(toast.id)
    }, toast.duration)
  }, [])

  const removeToast = useCallback((id) => {
    clearTimeout(timersRef.current[id])
    delete timersRef.current[id]
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  useEffect(() => {
    listeners.add(addToast)
    return () => {
      listeners.delete(addToast)
      Object.values(timersRef.current).forEach(clearTimeout)
    }
  }, [addToast])

  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.type}`}>
          <span className="toast-icon">
            {t.type === 'error' ? '⚠' : t.type === 'success' ? '✓' : 'ℹ'}
          </span>
          <span className="toast-message">{t.message}</span>
          <button
            className="toast-close"
            onClick={() => removeToast(t.id)}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  )
}
