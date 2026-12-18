import { ArrowRight, Braces } from 'lucide-preact'
import { CodeBlock } from '../../app/CodeBlock'
import { ExampleCode } from '../../app/ExampleCode'
import type { Example } from '../../app/examples'
import './docs.css'

type ExamplePage = Exclude<Example, { Content: unknown }>

export function GoExample({ page }: { page: ExamplePage }) {
  const { setup, command, steps, methods, guide } = page.instructions
  return <div class="doc-layout">
    <article class="guide">
      <h1>{page.name}</h1>
      <div class="prose">
        <p>{page.description}</p>
        <h2>Try it locally</h2>
        <p>{setup}</p>
        <CodeBlock language="sh" code={command} />
        <ol>{steps.map(step => <li key={step}>{step}</li>)}</ol>
        <h2>Go source</h2>
      </div>
      <ExampleCode source={page.source} />
    </article>
    <div class="doc-rail example-related">
      <h2>Related methods</h2>
      {methods.map(method => <a key={method} href={`#api/${method}`}><Braces />{method}</a>)}
      <h2>Guides</h2>
      <a href="#docs/install">Install the SDK<ArrowRight /></a>
      <a href={guide.href}>{guide.name}<ArrowRight /></a>
    </div>
  </div>
}
