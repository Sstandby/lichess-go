import { useState } from 'preact/hooks'
import { ArrowLeft, ArrowUpRight, ChevronRight, Search, X } from 'lucide-preact'
import { CodeBlock } from '../../app/CodeBlock'
import { repo } from '../../app/project'
import { search } from '../../app/navigation/search'
import { methodEntry, methods, operations, services, type Method } from './methods'
import './reference.css'

const entries = methods.map(method => ({ ...methodEntry(method), method }))
const groups = services.map(name => ({ name, count: methods.filter(m => m.service === name).length }))

function Endpoint({ value }: { value: string }) {
  const [verb, path] = value.split(' ')
  return <span class="endpoint"><span data-verb={verb}>{verb}</span>{path}</span>
}

function ServiceList({ active }: { active: string }) {
  return <div class="service-list">
    <h2>Services</h2>
    {[{ name: '', count: methods.length }, ...groups].map(({ name, count }) =>
      <a key={name} href={name ? `#api/${name}` : '#api'} aria-current={name === active ? 'page' : undefined}>
        {name || 'All services'}<span>{count}</span>
      </a>)}
  </div>
}

function MethodList({ service }: { service: string }) {
  const [query, setQuery] = useState('')
  const results = search(query, entries, []).filter(entry => !service || entry.method.service === service)
  return <div class="reference-layout">
    <div>
      <h1>API reference</h1>
      <p class="reference-lead">{methods.length} Go methods across {services.length} services cover {operations} Lichess operations.</p>
      <div class="reference-controls">
        <div>
          <Search />
          <input type="search" aria-label="Filter methods" placeholder="Filter by method, endpoint, or scope…"
            value={query} onInput={e => setQuery(e.currentTarget.value)} spellcheck={false} />
          {query && <button type="button" aria-label="Clear filter" onClick={() => setQuery('')}><X /></button>}
        </div>
        <select aria-label="Service" value={service} onChange={e => { location.hash = `#api/${e.currentTarget.value}` }}>
          <option value="">All services</option>
          {services.map(name => <option key={name}>{name}</option>)}
        </select>
      </div>
      <div class="bar results-label">
        <h2>{service || 'All services'}</h2>
        <span role="status">{results.length} {results.length === 1 ? 'method' : 'methods'}</span>
      </div>
      <div class="method-list">
        {results.map(({ method, href }) =>
          <a key={method.name} href={href}>
            <span><strong>{method.name}</strong><Endpoint value={method.endpoint} /></span>
            <small>{method.response}</small><ChevronRight />
          </a>)}
        {!results.length && <div class="method-empty">
          <p>No matching methods{service && ` in ${service}`}.</p>
          <button onClick={() => setQuery('')}>Clear the search</button>
        </div>}
      </div>
    </div>
    <ServiceList active={service} />
  </div>
}

function MethodDetails({ method }: { method: Method }) {
  const { name, service, args, returns, description, response, operation, scopes, source } = method
  const call = `client.${name}(${args.map(([key]) => key).join(', ')})`
  const related = methods.filter(m => m.operation === operation && m !== method)
  return <div class="reference-layout">
    <article class="method-doc">
      <a href={`#api/${service}`} class="reference-back"><ArrowLeft />All {service} methods</a>
      <h1>{name}</h1>
      <p class="reference-lead">{description}</p>
      <Endpoint value={method.endpoint} />
      <dl>
        <dt>Operation ID</dt><dd>{operation}</dd>
        <dt>Response</dt><dd>{response}</dd>
        <dt>OAuth scopes</dt><dd>{scopes === '—' ? 'None listed. A token may still be required.' : scopes}</dd>
      </dl>
      <h2>Calling from Go</h2>
      <CodeBlock code={call} title="Method call" />
      <h2>Parameters</h2>
      <dl>{args.map(([key, type]) => <div key={key}><dt>{key}</dt><dd>{type}</dd></div>)}</dl>
      <h2>Returns</h2>
      <code>{returns}</code>
      {related.map(other => <a key={other.name} class="related-method" href={`#api/${other.name}`}>
        {other.name} returns {other.response}<ChevronRight />
      </a>)}
      <div class="reference-links">
        <a href={`${repo}/blob/main/${source}`} target="_blank" rel="noreferrer">Go source <ArrowUpRight /></a>
        <a href={`https://pkg.go.dev/github.com/Sstandby/lichess-go#${service}Service.${name.split('.')[1]}`}
          target="_blank" rel="noreferrer">pkg.go.dev <ArrowUpRight /></a>
      </div>
    </article>
    <ServiceList active={service} />
  </div>
}

export function Reference({ section }: { section: string }) {
  const method = methods.find(method => method.name === section)
  if (method) return <MethodDetails method={method} />
  return <MethodList key={section} service={services.includes(section) ? section : ''} />
}
