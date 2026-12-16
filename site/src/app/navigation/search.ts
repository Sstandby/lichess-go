export interface SearchEntry {
  name: string
  keywords?: string
  detail?: string
}

export function indexMethods(markdown: string) {
  const methods: { name: string, source: string, keywords: string, detail: string }[] = []
  let service = ''
  for (const line of markdown.split('\n')) {
    if (line.startsWith('## ')) service = line.slice(3).trim()
    const row = line.match(/^\| \[([^\]]+)\]\(\.\.\/(\S+) "([^"]+)"\) \| `([^`]+)`/)
    if (!row) continue
    const [, method, source, keywords, detail] = row
    methods.push({ name: `${service}.${method}`, source, keywords, detail })
  }
  return methods
}

export function search<T extends SearchEntry>(text: string, pages: T[], methods: T[]): T[] {
  const query = text.trim().toLowerCase()
  if (!query) return pages
  const words = query.split(/\s+/)
  return [...pages, ...methods].filter(entry => {
    const content = `${entry.name} ${entry.keywords ?? ''} ${entry.detail ?? ''}`.toLowerCase()
    return words.every(word => content.includes(word))
  })
}
