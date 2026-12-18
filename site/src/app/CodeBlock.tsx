import { useEffect, useRef, useState } from 'preact/hooks'
import { ArrowUpRight, Check, Copy, FileCode2, SquareTerminal } from 'lucide-preact'
import './code.css'

interface CodeProps {
  code: string
  language?: string
  title?: string
  href?: string
}

const tokens = /(\/\/[^\n]*|"(?:\\.|[^"\\])*"|`[^`]*`|\b(?:package|import|func|type|struct|for|if|else|return|defer|var|const|range|switch|case|default|nil|true|false|go|chan|select|break|continue|interface|map)\b|\b[A-Za-z_]\w*(?=\()|\b\d+\b)/g

function highlight(code: string) {
  return code.split(tokens).map((part, i, parts) => {
    if (i % 2 === 0) return part
    const kind = part.startsWith('//') ? 'comment' : /^["`]/.test(part) ? 'string'
      : parts[i + 1].startsWith('(') ? 'function' : /^\d/.test(part) ? 'number' : 'keyword'
    return <span key={i} class={kind}>{part}</span>
  })
}

export function CodeBlock({ code, language = 'go', title, href }: CodeProps) {
  const text = useRef<HTMLElement>(null)
  const [status, setStatus] = useState('')
  const terminal = language === 'sh'
  const label = title ?? (terminal ? 'Terminal' : 'Go')
  useEffect(() => {
    if (!status) return
    const timer = setTimeout(() => setStatus(''), 2000)
    return () => clearTimeout(timer)
  }, [status])

  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setStatus('Copied')
    } catch {
      if (text.current) window.getSelection()?.selectAllChildren(text.current)
      setStatus('Copy selection')
    }
  }

  return <div class={terminal ? 'code-block terminal' : 'code-block'}>
    <div class="bar">
      <span>{terminal ? <SquareTerminal /> : <FileCode2 />}
        {href ? <a href={href} target="_blank" rel="noreferrer">{label} <ArrowUpRight /></a> : label}
      </span>
      <button type="button" onClick={copy} aria-label={status || `Copy ${label}${terminal ? ' command' : ' code'}`}>
        {status === 'Copied' ? <Check /> : <Copy />}<span aria-live="polite">{status || 'Copy'}</span>
      </button>
    </div>
    <pre tabIndex={0} aria-label={label}><code ref={text}>{language === 'go' ? highlight(code) : code}</code></pre>
  </div>
}
