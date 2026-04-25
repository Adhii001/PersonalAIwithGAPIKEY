import { useState, useEffect, useCallback } from 'react'

const SECTIONS = [
  { id: 'appearance', label: 'Appearance', icon: 'palette' },
  { id: 'chat', label: 'Chat', icon: 'chat' },
  { id: 'about', label: 'About', icon: 'info' },
]

const THEME_OPTIONS = [
  { id: 'light', label: 'Light', icon: '☀️' },
  { id: 'dark', label: 'Dark', icon: '🌙' },
  { id: 'system', label: 'System', icon: '💻' },
]

const FONT_SIZE_OPTIONS = [
  { id: 'small', label: 'Small' },
  { id: 'medium', label: 'Medium' },
  { id: 'large', label: 'Large' },
]

function SectionIcon({ name }) {
  switch (name) {
    case 'palette':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="13.5" cy="6.5" r="2.5" />
          <circle cx="19" cy="13.5" r="2.5" />
          <circle cx="6" cy="12" r="2.5" />
          <circle cx="10" cy="19.5" r="2.5" />
          <path d="M12 2a10 10 0 0 0-1 19.9c1.3.1 2-.7 2-1.5 0-.4-.2-.7-.4-1-.5-.6-.5-1.5.4-2.1a2.5 2.5 0 0 1 3.5 1c.3.5.8.8 1.5.8A10 10 0 0 0 12 2z" />
        </svg>
      )
    case 'chat':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      )
    case 'info':
      return (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
      )
    default:
      return null
  }
}

function Toggle({ checked, onChange, id }) {
  return (
    <button
      id={id}
      role="switch"
      aria-checked={checked}
      className={`settings-toggle ${checked ? 'active' : ''}`}
      onClick={() => onChange(!checked)}
      type="button"
    >
      <span className="settings-toggle-thumb" />
    </button>
  )
}

function SegmentedControl({ options, value, onChange, id }) {
  return (
    <div className="segmented-control" id={id}>
      {options.map((opt) => (
        <button
          key={opt.id}
          className={`segmented-btn ${value === opt.id ? 'active' : ''}`}
          onClick={() => onChange(opt.id)}
          type="button"
        >
          {opt.icon && <span className="segmented-icon">{opt.icon}</span>}
          {opt.label}
        </button>
      ))}
    </div>
  )
}

export default function SettingsModal({ open, onClose, settings, onUpdate, onReset }) {
  const [activeSection, setActiveSection] = useState('appearance')

  // Close on Escape
  useEffect(() => {
    if (!open) return
    const handler = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  // Prevent body scroll when open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => { document.body.style.overflow = '' }
  }, [open])

  const handleBackdropClick = useCallback((e) => {
    if (e.target === e.currentTarget) onClose()
  }, [onClose])

  if (!open) return null

  return (
    <div className="settings-overlay" onClick={handleBackdropClick}>
      <div className="settings-modal">
        {/* Header */}
        <div className="settings-header">
          <h2 className="settings-title">Settings</h2>
          <button className="settings-close" onClick={onClose} title="Close settings">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="settings-body">
          {/* Side navigation */}
          <nav className="settings-nav">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                className={`settings-nav-btn ${activeSection === s.id ? 'active' : ''}`}
                onClick={() => setActiveSection(s.id)}
                type="button"
              >
                <SectionIcon name={s.icon} />
                {s.label}
              </button>
            ))}
          </nav>

          {/* Content */}
          <div className="settings-content">
            {activeSection === 'appearance' && (
              <div className="settings-section" key="appearance">
                <h3 className="settings-section-title">Appearance</h3>
                <p className="settings-section-desc">Customize how Personal AI looks</p>

                <div className="settings-group">
                  <div className="settings-row">
                    <div className="settings-row-info">
                      <span className="settings-label">Theme</span>
                      <span className="settings-sublabel">Choose your preferred color scheme</span>
                    </div>
                  </div>
                  <SegmentedControl
                    id="theme-selector"
                    options={THEME_OPTIONS}
                    value={settings.theme}
                    onChange={(v) => onUpdate('theme', v)}
                  />
                </div>

                <div className="settings-group">
                  <div className="settings-row">
                    <div className="settings-row-info">
                      <span className="settings-label">Font Size</span>
                      <span className="settings-sublabel">Adjust the text size in chat</span>
                    </div>
                  </div>
                  <SegmentedControl
                    id="fontsize-selector"
                    options={FONT_SIZE_OPTIONS}
                    value={settings.fontSize}
                    onChange={(v) => onUpdate('fontSize', v)}
                  />
                </div>

                <div className="settings-group">
                  <div className="settings-row">
                    <div className="settings-row-info">
                      <span className="settings-label">Particle Background</span>
                      <span className="settings-sublabel">Show animated particles in the chat area</span>
                    </div>
                    <Toggle
                      id="particles-toggle"
                      checked={settings.showParticles}
                      onChange={(v) => onUpdate('showParticles', v)}
                    />
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'chat' && (
              <div className="settings-section" key="chat">
                <h3 className="settings-section-title">Chat</h3>
                <p className="settings-section-desc">Control chat behavior</p>

                <div className="settings-group">
                  <div className="settings-row">
                    <div className="settings-row-info">
                      <span className="settings-label">Send on Enter</span>
                      <span className="settings-sublabel">Press Enter to send message, Shift+Enter for new line</span>
                    </div>
                    <Toggle
                      id="enter-toggle"
                      checked={settings.sendOnEnter}
                      onChange={(v) => onUpdate('sendOnEnter', v)}
                    />
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'about' && (
              <div className="settings-section" key="about">
                <h3 className="settings-section-title">About</h3>
                <p className="settings-section-desc">Information about Personal AI</p>

                <div className="settings-group about-info">
                  <div className="about-row">
                    <span className="about-key">Version</span>
                    <span className="about-value">1.0.0</span>
                  </div>
                  <div className="about-row">
                    <span className="about-key">Frontend</span>
                    <span className="about-value">React + Vite</span>
                  </div>
                  <div className="about-row">
                    <span className="about-key">Backend</span>
                    <span className="about-value">FastAPI + Python</span>
                  </div>
                  <div className="about-row">
                    <span className="about-key">AI Provider</span>
                    <span className="about-value">Google Gemini</span>
                  </div>
                </div>

                <button className="settings-reset-btn" onClick={onReset} type="button">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="1 4 1 10 7 10" />
                    <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                  </svg>
                  Reset to Defaults
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
