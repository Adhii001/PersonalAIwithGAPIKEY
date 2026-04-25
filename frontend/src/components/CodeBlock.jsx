import { useState, useCallback } from 'react'

function extractLanguage(className) {
  if (!className) return null
  const match = className.match(/language-(\w+)/)
  return match ? match[1] : null
}

function formatLanguage(lang) {
  const MAP = {
    js: 'JavaScript',
    jsx: 'JSX',
    ts: 'TypeScript',
    tsx: 'TSX',
    py: 'Python',
    python: 'Python',
    rb: 'Ruby',
    go: 'Go',
    rs: 'Rust',
    java: 'Java',
    cpp: 'C++',
    c: 'C',
    cs: 'C#',
    html: 'HTML',
    css: 'CSS',
    scss: 'SCSS',
    json: 'JSON',
    yaml: 'YAML',
    yml: 'YAML',
    xml: 'XML',
    sql: 'SQL',
    bash: 'Bash',
    sh: 'Shell',
    zsh: 'Shell',
    md: 'Markdown',
    markdown: 'Markdown',
    dockerfile: 'Dockerfile',
    graphql: 'GraphQL',
    swift: 'Swift',
    kotlin: 'Kotlin',
    php: 'PHP',
    lua: 'Lua',
    r: 'R',
    dart: 'Dart',
    toml: 'TOML',
    ini: 'INI',
    vim: 'Vim',
    diff: 'Diff',
  }
  return MAP[lang?.toLowerCase()] || lang?.toUpperCase() || 'Code'
}

export default function CodeBlock({ children, className, ...props }) {
  const [copied, setCopied] = useState(false)
  const language = extractLanguage(className)
  const code = String(children).replace(/\n$/, '')

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(code)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = code
      ta.style.position = 'fixed'
      ta.style.left = '-9999px'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2200)
  }, [code])

  return (
    <div className="code-block">
      <div className="code-block-header">
        <span className="code-block-lang">
          {formatLanguage(language)}
        </span>
        <button
          className={`code-block-copy ${copied ? 'copied' : ''}`}
          onClick={handleCopy}
          title={copied ? 'Copied!' : 'Copy code'}
        >
          {copied ? (
            <>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Copied
            </>
          ) : (
            <>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
              Copy
            </>
          )}
        </button>
      </div>
      <pre className="code-block-pre">
        <code className={className} {...props}>
          {code}
        </code>
      </pre>
    </div>
  )
}

// Wrapper for ReactMarkdown's `components` prop
export function markdownComponents() {
  return {
    code({ node, inline, className, children, ...props }) {
      if (inline) {
        return <code className="inline-code" {...props}>{children}</code>
      }
      return (
        <CodeBlock className={className} {...props}>
          {children}
        </CodeBlock>
      )
    },
    pre({ children }) {
      // When CodeBlock is used, ReactMarkdown wraps in <pre> — we strip the outer <pre>
      return <>{children}</>
    },
  }
}
