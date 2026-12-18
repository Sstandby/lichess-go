import { useEffect, useRef, useState } from 'preact/hooks'
import { ArrowUpRight, LoaderCircle, Play, RefreshCw } from 'lucide-preact'
import { CodeBlock } from '../../app/CodeBlock'
import { dailyProgram } from '../../app/examples'
import { install } from '../../app/project'
import { getPuzzle, type Puzzle } from '../puzzle/api'
import { guides } from './catalog'
import { Document } from './Document'
import './quick-start.css'

const steps = [
  { id: 'install', name: 'Install the SDK' },
  { id: 'request', name: 'Make your first request' },
  { id: 'run', name: 'Run the program' },
  { id: 'next', name: 'Where to go next' },
]

function ChessDiagram() {
  return <svg class="start-art" aria-hidden="true" viewBox="0 0 300 176">
    <defs>
      <pattern id="squares" width="72" height="72" patternUnits="userSpaceOnUse">
        <path d="M0 0h36v36H0zM36 36h36v36H36z" fill="currentColor" opacity=".12" />
        <path d="M0 0H72V72H0ZM36 0V72M0 36H72" fill="none" stroke="currentColor" stroke-width=".7" opacity=".4" />
      </pattern>
      <radialGradient id="vignette"><stop offset=".36" stop-color="white" /><stop offset="1" stop-color="black" /></radialGradient>
      <mask id="fade"><ellipse cx="150" cy="94" rx="154" ry="86" fill="url(#vignette)" /></mask>
    </defs>
    <g mask="url(#fade)">
      <g transform="matrix(1 .5 -1 .5 152 86)">
        <rect x="-180" y="-180" width="360" height="360" fill="url(#squares)" />
        <path d="M0 0h36v36H0z" fill="currentColor" opacity=".35" />
        <path d="M18 18h72v-36" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="5 3" />
        <circle cx="90" cy="-18" r="5" fill="currentColor" />
      </g>
    </g>
    <ellipse cx="152" cy="103" rx="27" ry="7" fill="#080b0d" opacity=".48" />
    <image href="./pieces/gioco/bR.svg" x="197" y="14" width="54" height="58" />
    <image href="./pieces/gioco/wN.svg" x="113" y="34" width="78" height="78" />
    <image href="./pieces/gioco/wP.svg" x="57" y="66" width="46" height="46" />
  </svg>
}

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
      <ChessDiagram />
    </div>
    <div class="steps">
      {steps.map(({ id, name }, index) => <section key={id}>
        <h2 id={id}><a href={`#docs/${id}`}>{name}</a></h2>
        <div class="prose">{content[index]}</div>
      </section>)}
    </div>
  </Document>
}
