import { createPortal } from 'preact/compat'
import { useEffect, useRef, useState } from 'preact/hooks'
import { ArrowDown, ArrowUp, ArrowUpRight, CodeXml, CornerDownLeft, Search, X } from 'lucide-preact'
import operations from '../../../../api/operations.md?raw'
import { examples, groupName } from '../examples'
import { repo, resources } from '../project'
import { indexMethods, search, type SearchEntry } from './search'
import './command.css'

interface Item extends SearchEntry {
  group: string
  href: string
  Icon: typeof Search
}

const pages: Item[] = [
  ...examples.map(page => ({
    name: page.name, Icon: page.Icon, keywords: page.keywords, group: groupName(page), href: `#${page.id}`,
  })),
  ...resources.map(entry => ({ ...entry, group: 'Resources' })),
]

const methods: Item[] = indexMethods(operations).map(({ source, ...method }) => ({
  ...method, group: 'Go methods', href: `${repo}/blob/main/${source}`, Icon: CodeXml,
}))

export function CommandMenu({ onNavigate }: { onNavigate: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const items = search(query, pages, methods)
  const selected = items[active]

  function open() {
    setQuery('')
    setActive(0)
    dialog.current?.showModal()
    input.current?.focus()
    document.getElementById('command-options')?.scrollTo(0, 0)
  }

  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      const shortcut = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k'
      const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement
      if (shortcut || (!typing && event.key === '/')) {
        event.preventDefault()
        if (dialog.current?.open) dialog.current?.close()
        else if (!document.querySelector('dialog[open]')) open()
      }
    }
    window.addEventListener('keydown', keyboard)
    return () => window.removeEventListener('keydown', keyboard)
  }, [])

  function choose(item: Item) {
    dialog.current?.close()
    onNavigate()
    if (item.href.startsWith('#')) location.hash = item.href
    else window.open(item.href, '_blank', 'noopener,noreferrer')
  }

  function highlight(index: number) {
    setActive(index)
    document.getElementById(`command-${index}`)?.scrollIntoView({ block: 'nearest' })
  }

  return <>
    <button class="nav-search" aria-label="Search examples" aria-haspopup="dialog" onClick={open}>
      <Search /><span>Search…</span><kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>
    </button>
    {createPortal(<dialog ref={dialog} class="commands" aria-label="Search examples and Go methods"
      onClick={e => { if (e.target === dialog.current) dialog.current?.close() }}>
      <div class="command-body">
        <div class="command-input">
          <Search />
          <input ref={input} role="combobox" aria-expanded="true" aria-autocomplete="list" aria-controls="command-options"
            aria-label="Search examples and Go methods" placeholder="Search examples, Go methods, or endpoints…"
            aria-activedescendant={selected ? `command-${active}` : undefined} value={query} spellcheck={false}
            onInput={e => {
              setQuery(e.currentTarget.value)
              setActive(0)
              document.getElementById('command-options')?.scrollTo(0, 0)
            }}
            onKeyDown={e => {
              if (!items.length || e.isComposing) return
              if (e.key === 'Enter') choose(selected)
              else if (e.key === 'ArrowDown') highlight((active + 1) % items.length)
              else if (e.key === 'ArrowUp') highlight((active + items.length - 1) % items.length)
              else return
              e.preventDefault()
            }} />
          <button aria-label="Close search" onClick={() => dialog.current?.close()}><X /></button>
        </div>
        <div role="listbox" id="command-options" aria-label="Search results">
          {items.map(({ name, Icon, group, href, detail }, index) =>
            <div key={href}>
              {items[index - 1]?.group !== group && <strong role="presentation">{group}</strong>}
              <div role="option" aria-selected={active === index} id={`command-${index}`}
                onPointerMove={e => { if (e.pointerType === 'mouse') setActive(index) }}
                onMouseDown={e => e.preventDefault()} onClick={() => choose(items[index])}>
                <Icon /><span>{name}</span>{detail && <small>{detail}</small>}
                {!href.startsWith('#') && <ArrowUpRight />}
              </div>
            </div>)}
          {!items.length && <p role="status">No results. Try “PGN” or “Games.ByUser”.</p>}
        </div>
        <div class="command-help">
          <span><kbd><ArrowUp /></kbd><kbd><ArrowDown /></kbd> Navigate</span>
          <span><kbd><CornerDownLeft /></kbd> {selected && !selected.href.startsWith('#') ? 'Open link' : 'Go to page'}</span>
          <span><kbd>Esc</kbd> Close</span>
        </div>
      </div>
    </dialog>, document.body)}
  </>
}
