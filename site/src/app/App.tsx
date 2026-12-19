import { lazy, Suspense } from 'preact/compat'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { ArrowUpRight, BookOpen, ChessKnight, ChevronRight, CodeXml, Menu, Moon, PanelLeftClose, PanelLeftOpen, Sun, X } from 'lucide-preact'
import banner from '../../../docs/assets/banner.svg?url'
import { currentRoute, groupName, type Page } from './pages'
import { Reference } from '../features/reference/Reference'
import { GoExample } from '../features/docs/GoExample'
import { ExampleCode } from './ExampleCode'
import { Sidebar } from './navigation/Sidebar'
import { repo, version } from './project'

const Guide = lazy(() => import('../features/docs/Guide'))
const narrow = matchMedia('(max-width: 1000px)')

export function App() {
  const [{ page, section }, setRoute] = useState(currentRoute)
  const [light, setLight] = useState(localStorage.getItem('theme') === 'light')
  const [collapsed, setCollapsed] = useState(localStorage.getItem('sidebar') === 'collapsed')
  const [mobile, setMobile] = useState(narrow.matches)
  const [menu, setMenu] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const compact = !mobile && collapsed

  useLayoutEffect(() => {
    function navigate() {
      const route = currentRoute()
      setRoute(route)
      setMenu(false)
      dialog.current?.close()
      if (!('group' in route.page) || route.page.id === 'api') window.scrollTo(0, 0)
    }
    function resize() {
      setMobile(narrow.matches)
      setMenu(false)
    }
    window.addEventListener('hashchange', navigate)
    narrow.addEventListener('change', resize)
    return () => {
      window.removeEventListener('hashchange', navigate)
      narrow.removeEventListener('change', resize)
    }
  }, [])
  useEffect(() => {
    document.title = `${page.name} · lichess-go`
  }, [page])
  useEffect(() => {
    document.documentElement.classList.toggle('light-mode', light)
    localStorage.setItem('theme', light ? 'light' : 'dark')
  }, [light])

  function collapseSidebar(value: boolean) {
    localStorage.setItem('sidebar', value ? 'collapsed' : 'expanded')
    setCollapsed(value)
  }

  return <div class={compact ? 'compact' : ''}>
    <header>
      {mobile && <button type="button" class="icon menu" aria-label="Toggle navigation" aria-controls="sidebar"
        aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X /> : <Menu />}</button>}
      <div class="identity">
        <a class="brand" href="#opening" onClick={() => setMenu(false)}>
          <img src={compact ? './knight.svg' : banner} alt="lichess-go" />
        </a>
        {!compact && !mobile && <a class="version" href={`${repo}/releases/tag/${version}`}>{version}</a>}
      </div>
      {!mobile && <div class="crumbs">
        <button class="icon" aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
          title={compact ? 'Expand sidebar' : 'Collapse sidebar'} aria-controls="sidebar"
          onClick={() => collapseSidebar(!collapsed)}>{compact ? <PanelLeftOpen /> : <PanelLeftClose />}</button>
        <span>{groupName(page)}</span><ChevronRight />{page.name}
      </div>}
      <div class="links">
        {!('Content' in page) ? <a href="#opening"><ChessKnight />Playground</a> : <a href="#docs"><BookOpen />Docs</a>}
        <a href={repo} target="_blank" rel="noreferrer">GitHub <ArrowUpRight /></a>
        <button class="icon" aria-label={light ? 'Use dark theme' : 'Use light theme'} onClick={() => setLight(!light)}>
          {light ? <Moon /> : <Sun />}
        </button>
      </div>
    </header>
    {menu && <button class="scrim" aria-label="Close navigation" tabIndex={-1} onClick={() => setMenu(false)} />}
    <Sidebar compact={compact} page={page} open={menu} onClose={() => setMenu(false)} />
    <main inert={menu}>
      <div class="container">
        <PageView page={page} section={section} showCode={() => dialog.current?.showModal()} />
      </div>
    </main>
    <dialog ref={dialog} aria-label="Go example" onClick={event => { if (event.target === dialog.current) dialog.current?.close() }}>
      <section><div class="bar"><h2>{page.name} in Go</h2>
        <button class="icon" aria-label="Close" onClick={() => dialog.current?.close()}><X /></button></div>
        {'Content' in page && <ExampleCode key={page.id} source={page.source} />}
      </section>
    </dialog>
  </div>
}

function PageView({ page, section, showCode }: { page: Page, section: string, showCode: () => void }) {
  if ('group' in page) {
    if (page.id === 'api') return <Reference section={section} />
    return <Suspense fallback={<p role="status">Loading documentation…</p>}>
      <Guide key={page.id} page={page} section={section} />
    </Suspense>
  }

  if ('instructions' in page) return <GoExample key={page.id} page={page} />
  return <>
    <div class="intro">
      <h1>{page.name}</h1>
      <button class="secondary" onClick={showCode}><CodeXml />View Go code</button>
      <p>{page.description}</p>
    </div>
    <Suspense fallback={<p role="status">Loading…</p>}><page.Content /></Suspense>
  </>
}
