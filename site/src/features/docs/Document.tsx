import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { ArrowLeft, ArrowRight, Check, ChevronDown, Link2, List } from 'lucide-preact'
import type { ComponentChildren } from 'preact'
import { guides, type GuidePage } from './catalog'
import './docs.css'

export interface Section {
  name: string
  id: string
  nested?: boolean
}

function Contents({ sections, page }: { sections: Section[], page: string }) {
  const [active, setActive] = useState('')
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const headings = sections.map(s => document.getElementById(s.id))
    function update() {
      const bottom = Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight
      const index = bottom ? headings.length - 1 : headings.findLastIndex(el => el && el.getBoundingClientRect().top <= 124)
      setActive(sections[Math.max(index, 0)]?.id)
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [sections])

  return <div class="contents" role="navigation" aria-label="On this page">
    <div class="contents-label"><List />On this page</div>
    <button class="contents-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
      <List />On this page<ChevronDown />
    </button>
    <div class={open ? 'contents-list expanded' : 'contents-list'}>
      {sections.map(({ id, name, nested }) => <a key={id} class={nested ? 'sub' : ''}
        href={`#${page}/${id}`} onClick={() => setOpen(false)}
        aria-current={id === active ? 'location' : undefined}>{name}</a>)}
    </div>
  </div>
}

function CopyPage() {
  const [status, setStatus] = useState('')
  useEffect(() => {
    if (!status) return
    const timer = setTimeout(() => setStatus(''), 2000)
    return () => clearTimeout(timer)
  }, [status])

  async function copy() {
    try {
      await navigator.clipboard.writeText(location.href)
      setStatus('Link copied')
    } catch {
      setStatus('Copy the address bar URL')
    }
  }
  return <button class="copy-page" onClick={copy}>{status === 'Link copied' ? <Check /> : <Link2 />}
    <span aria-live="polite">{status || 'Copy link'}</span>
  </button>
}

export function Document({ page, section, sections, children }: {
  page: GuidePage, section: string, sections: Section[], children: ComponentChildren
}) {
  const index = guides.indexOf(page)
  const previous = guides[index - 1]
  const next = guides[index + 1]
  const article = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const heading = document.getElementById(section)
    if (heading && article.current?.contains(heading)) heading.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [page, section])

  return <div class="doc-layout">
    <div class="doc-rail">
      {sections.length > 0 && <Contents page={page.id} sections={sections} />}
      <CopyPage />
    </div>
    <article ref={article} class="guide">
      {children}
      <div class="guide-pager">
        {previous && <a href={`#${previous.id}`}><small><ArrowLeft />Previous</small>{previous.name}</a>}
        {next && <a class="next-page" href={`#${next.id}`}><small>Next<ArrowRight /></small>{next.name}</a>}
      </div>
    </article>
  </div>
}
