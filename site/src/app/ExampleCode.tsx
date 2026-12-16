import { useState } from 'preact/hooks'
import { ArrowUpRight, Check, Copy } from 'lucide-preact'
import type { Example } from './examples'
import { repo } from './project'
import './code.css'

export function ExampleCode({ source }: { source: Example['source'] }) {
  const [selected, setSelected] = useState(0)
  const files = [source, ...source.related ?? []]
  const { path, code } = files[selected]
  const [copied, setCopied] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied('Copied')
    } catch {
      setCopied('Select code to copy')
    }
    setTimeout(() => setCopied(''), 2000)
  }
  return <div class="source">
    {files.length > 1 && <div class="source-picker" role="group" aria-label="Example files">
      {files.map(({ path, label }, index) => <button type="button" key={path} aria-pressed={selected === index}
        onClick={() => { setSelected(index); setCopied('') }}>{label || path}</button>)}
    </div>}
    <div class="bar"><a href={`${repo}/blob/main/${path}`} target="_blank" rel="noreferrer">{path} <ArrowUpRight /></a>
      <button onClick={copy}>{copied === 'Copied' ? <Check /> : <Copy />}{copied || 'Copy'}</button></div>
    <pre key={path}><code>{code.split(/(\/\/[^\n]*|"(?:\\.|[^"\\])*"|`[^`]*`|\b(?:package|import|func|type|struct|for|if|return|defer|var|range|switch|case|nil)\b)/g)
      .map((part, i) => i % 2 === 0 ? part : <span key={i} class={part.startsWith('//') ? 'comment' : /^\w/.test(part) ? 'keyword' : 'string'}>{part}</span>)}</code></pre>
  </div>
}
