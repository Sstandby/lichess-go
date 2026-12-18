import { useState } from 'preact/hooks'
import { CodeBlock } from './CodeBlock'
import type { Example } from './examples'
import { repo } from './project'

export function ExampleCode({ source }: { source: Example['source'] }) {
  const [selected, setSelected] = useState(0)
  const files = [source, ...source.related ?? []]
  const { path, code } = files[selected]
  return <div class="source">
    {files.length > 1 && <div class="source-picker" role="group" aria-label="Example files">
      {files.map(({ path, label }, index) => <button type="button" key={path} aria-pressed={selected === index}
        onClick={() => setSelected(index)}>{label || path}</button>)}
    </div>}
    <CodeBlock key={path} code={code} title={path === 'README.md' ? 'main.go' : path}
      href={path === 'README.md' ? undefined : `${repo}/blob/main/${path}`} />
  </div>
}
