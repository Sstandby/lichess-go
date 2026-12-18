import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const root = new URL('../../', import.meta.url)
const read = (file: string) => readFileSync(new URL(file, root), 'utf8')

function declaration(lines: string[], line: number, name: string) {
  const [service, method] = name.split('.')
  const prefix = `func (s ${service}Service) ${method}(`
  const signature = lines[line - 1]
  if (!signature?.startsWith(prefix) || !signature.endsWith(' {')) {
    throw new Error(`Stale source location for ${name}. Run go generate ./...`)
  }
  const notes: string[] = []
  for (let i = line - 2; lines[i]?.startsWith('// '); --i) notes.unshift(lines[i].slice(3))
  const [params, returns] = signature.slice(prefix.length, -2).split(') ')
  if (!returns || !params.startsWith('ctx context.Context')) throw new Error(`Invalid signature for ${name}`)
  const args = params.split(', ').map(param => param.split(' '))
  return { args, returns, description: notes.join(' ') }
}

export function buildReference(markdown = read('api/operations.md')) {
  const files = new Map<string, string[]>()
  const methods = []
  let service = ''
  for (const line of markdown.split('\n')) {
    if (line.startsWith('## ')) service = line.slice(3).trim()
    if (!line.startsWith('| [')) continue
    const row = line.match(/^\| \[(\w+)\]\(\.\.\/(\w+\.go)#L(\d+) "([^"]+)"\) \| `([^`]+)` \| ([^|]+) \| (.+) \|/)
    if (!row) throw new Error(`Unexpected method row: ${line}`)
    const [, method, file, number, operation, endpoint, response, scopes] = row
    if (!files.has(file)) files.set(file, read(file).split(/\r?\n/))
    const name = `${service}.${method}`
    methods.push({
      name, service, operation, endpoint, response,
      scopes: scopes.replaceAll('`', ''),
      source: `${file}#L${number}`,
      ...declaration(files.get(file)!, Number(number), name),
    })
  }
  const count = Number(markdown.match(/(\d+) Go methods/)?.[1])
  if (!count || count !== methods.length || new Set(methods.map(m => m.name)).size !== count) {
    throw new Error('Missing or duplicate Go methods in api/operations.md')
  }
  return methods
}

if (import.meta.main) {
  mkdirSync('generated', { recursive: true })
  writeFileSync('generated/methods.json', JSON.stringify(buildReference()))
}
