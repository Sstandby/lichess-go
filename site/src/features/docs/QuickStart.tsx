import { useEffect, useRef, useState } from 'preact/hooks'
import { ArrowUpRight, LoaderCircle, Play, RefreshCw } from 'lucide-preact'
import { CodeBlock } from '../../app/CodeBlock'
import { dailyProgram } from '../../app/examples'
import { install } from '../../app/project'
import { getPuzzle, type Puzzle } from '../puzzle/api'
import { guides } from './catalog'
import { Document } from './Document'
import knight from './quick-start-knight.webp'
import './quick-start.css'

const steps = [
  { id: 'install', name: 'Install the SDK' },
  { id: 'request', name: 'Make your first request' },
  { id: 'run', name: 'Run the program' },
  { id: 'next', name: 'Where to go next' },
]

function Install() {
  const [fresh, setFresh] = useState(true)
  const commands = fresh ? `mkdir daily-puzzle\ncd daily-puzzle\ngo mod init example.com/daily-puzzle\n${install}` : install
  return <>
    <p>Start in a new directory or add the SDK to a project that already has a <code>go.mod</code> file.</p>
    <div class="module-tabs" role="group" aria-label="Project setup">
      <button aria-pressed={fresh} onClick={() => setFresh(true)}>New project</button>
      <button aria-pressed={!fresh} onClick={() => setFresh(false)}>Existing module</button>
    </div>
    <CodeBlock key={commands} language="sh" code={commands} />
  </>
}

function RunPuzzle() {
  const [result, setResult] = useState<Puzzle['puzzle']>()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])

  async function run() {
    const controller = new AbortController()
    request.current = controller
    setPending(true)
    setError('')
    setResult(undefined)
    try {
      const response = await getPuzzle(controller.signal)
      setResult(response.puzzle)
    } catch (err) {
      if (!controller.signal.aborted) setError((err as Error).message)
    } finally {
      setPending(false)
    }
  }

  return <>
    <p>Run the program in the directory containing <code>main.go</code>. It prints a puzzle link and its rating.</p>
    <CodeBlock language="sh" code="go run main.go" />
    <div class="request-demo">
      <div class="bar">
        <span><strong>GET</strong> /api/puzzle/daily</span>
        <button disabled={pending} onClick={run}>
          {pending ? <><LoaderCircle class="spin" />Fetching…</> : result ? <><RefreshCw />Run again</> : <><Play />Try request</>}
        </button>
      </div>
      <div role="status">
        {result ? <><a href={`https://lichess.org/training/${result.id}`} target="_blank" rel="noreferrer">
          https://lichess.org/training/{result.id} <ArrowUpRight />
        </a><br />Rating {result.rating}</> : error ? <span role="alert">{error}</span> :
          'Try the same public request here with the Go client compiled to WebAssembly.'}
      </div>
    </div>
  </>
}

export function QuickStart({ section }: { section: string }) {
  const content = [
    <Install />,
    <>
      <p>Save this as <code>main.go</code>. The client calls <a href="#api/Puzzles.Daily"><code>Puzzles.Daily</code></a> with
        a five-second deadline. Replace <code>DailyPuzzleCLI</code> with your app’s name.</p>
      <CodeBlock title="main.go" code={dailyProgram} />
    </>,
    <RunPuzzle />,
    <ul>
      <li>Connect a user account with <a href="#authentication/browser-sign-in">OAuth and PKCE</a>.</li>
      <li><a href="#streaming">Stream games</a> one at a time or <a href="#bot">listen for bot events</a>.</li>
      <li>Look up parameters and response types in the <a href="#api">API reference</a>.</li>
    </ul>,
  ]

  return <Document page={guides[0]} section={section} sections={steps}>
    <div class="start-intro">
      <div>
        <h1>Quick start</h1>
        <p>Fetch today’s Lichess puzzle with Go. You’ll need <a class="guide-link" href="https://go.dev/doc/install"
          target="_blank" rel="noreferrer">Go 1.23 or later</a>. No API token required.</p>
      </div>
      <img class="start-art" src={knight} width="960" height="562" alt="" />
    </div>
    <div class="steps">
      {steps.map(({ id, name }, index) => <section key={id}>
        <h2 id={id}><a href={`#docs/${id}`}>{name}</a></h2>
        <div class="prose">{content[index]}</div>
      </section>)}
    </div>
  </Document>
}
