import { useEffect, useState } from 'preact/hooks'
import { ArrowUpRight, Check, ChevronDown, Copy, SquareTerminal } from 'lucide-preact'
import { pages, groupName, type Page } from '../pages'
import { install, resources } from '../project'
import { CommandMenu } from './CommandMenu'
import './navigation.css'

const docs = ['Documentation', 'Guides', 'Go examples', 'Project']
const playground = ['Playground', 'Go examples', 'Documentation']

function InstallCommand() {
  const [status, setStatus] = useState<'idle' | 'copied' | 'manual'>('idle')
  useEffect(() => {
    if (status !== 'copied') return
    const timeout = setTimeout(() => setStatus('idle'), 2000)
    return () => clearTimeout(timeout)
  }, [status])

  async function copy() {
    try {
      await navigator.clipboard.writeText(install)
      setStatus('copied')
    } catch {
      setStatus('manual')
    }
  }
  if (status === 'manual') {
    return <input class="manual-command" readOnly value={install} aria-label="Install command"
      ref={input => input?.select()} onBlur={() => setStatus('idle')} />
  }
  const label = status === 'copied' ? 'Copied' : 'Copy install command'
  return <button class="install" aria-label={label} title={install} onClick={copy}>
    <SquareTerminal /><span aria-live="polite">{label}</span>{status === 'copied' ? <Check /> : <Copy />}
  </button>
}

interface SidebarProps {
  page: Page
  compact: boolean
  open: boolean
  onClose: () => void
}

export function Sidebar({ page, compact, open, onClose }: SidebarProps) {
  const groups = 'Content' in page ? playground : docs
  const [folded, setFolded] = useState<string[]>([])
  useEffect(() => {
    setFolded(previous => previous.filter(group => group !== groupName(page)))
  }, [page])

  useEffect(() => {
    if (!open) return
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) onClose()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [open, onClose])

  return <aside class={open ? 'open' : ''} id="sidebar">
    <CommandMenu onNavigate={onClose} />
    <nav aria-label="Main">
      {groups.map(group => {
        const entries = pages.filter(entry => groupName(entry) === group)
        const expanded = compact || !folded.includes(group)
        return <section class="nav-group" key={group} aria-label={group}>
          {!compact && <h2>
            <button aria-expanded={expanded} onClick={() => setFolded(expanded ? [...folded, group] : folded.filter(g => g !== group))}>
              {group}<ChevronDown />
            </button>
          </h2>}
          {expanded && <div class="branches">
            {entries.map(entry => <a key={entry.id} href={`#${entry.id}`} title={compact ? entry.name : undefined}
              aria-label={entry.name} aria-current={entry.id === page.id ? 'page' : undefined} onClick={onClose}>
              <entry.Icon />{!compact && entry.name}
            </a>)}
          </div>}
        </section>
      })}
      <section class="resources" aria-label="Resources">
        {!compact && <h2>Resources</h2>}
        {resources.map(({ name, href, Icon }) => <a key={name} href={href} target="_blank" rel="noreferrer"
          aria-label={name} title={compact ? name : undefined}>
          <Icon />{!compact && <>{name}<ArrowUpRight /></>}
        </a>)}
      </section>
    </nav>
    <footer>
      <InstallCommand />
      {!compact && <div><a href="./licenses.txt">Licenses</a><a href="./pieces/gioco/README.txt">Gioco pieces</a></div>}
    </footer>
  </aside>
}
