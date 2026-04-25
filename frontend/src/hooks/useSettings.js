import { useState, useEffect, useCallback } from 'react'

const STORAGE_KEY = 'personal-ai-settings'

const DEFAULT_SETTINGS = {
  theme: 'dark',        // 'light' | 'dark' | 'system'
  fontSize: 'medium',   // 'small' | 'medium' | 'large'
  showParticles: true,
  sendOnEnter: true,
}

function getSystemTheme() {
  if (typeof window === 'undefined') return 'dark'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      return { ...DEFAULT_SETTINGS, ...parsed }
    }
  } catch {
    // corrupted storage — ignore
  }
  return { ...DEFAULT_SETTINGS }
}

function saveSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // quota exceeded — silently fail
  }
}

function applyTheme(theme) {
  const resolved = theme === 'system' ? getSystemTheme() : theme
  document.documentElement.setAttribute('data-theme', resolved)
}

function applyFontSize(fontSize) {
  document.documentElement.setAttribute('data-fontsize', fontSize)
}

export default function useSettings() {
  const [settings, setSettings] = useState(loadSettings)

  // Apply theme + font size on mount and changes
  useEffect(() => {
    applyTheme(settings.theme)
    applyFontSize(settings.fontSize)
    saveSettings(settings)
  }, [settings])

  // Listen for system theme changes when in "system" mode
  useEffect(() => {
    if (settings.theme !== 'system') return

    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = () => applyTheme('system')
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [settings.theme])

  const updateSetting = useCallback((key, value) => {
    setSettings((prev) => ({ ...prev, [key]: value }))
  }, [])

  const resetSettings = useCallback(() => {
    setSettings({ ...DEFAULT_SETTINGS })
  }, [])

  return { settings, updateSetting, resetSettings }
}
