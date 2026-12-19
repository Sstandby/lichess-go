import { repo } from '../../app/project.ts'

export const sources = {
  usage: 'README.md',
  authentication: 'docs/authentication.md',
  streaming: 'docs/streaming.md',
  errors: 'docs/operations.md',
  contributing: 'CONTRIBUTING.md',
  specification: 'api/README.md',
  playground: 'site/README.md',
}

const routes = new Map(Object.entries(sources).map(([page, path]) => [path, page]))
const examples: Record<string, string> = {
  bot: 'bot', discord: 'discord', web: 'web', opening: 'opening', practice: 'puzzle', titledwins: 'player', insights: 'insights',
}

export function guideLink(source: string, href: string, services: string[]) {
  const site = 'https://sstandby.github.io/lichess-go/'
  if (href.startsWith(site + '#')) return href.slice(site.length)
  if (/^https?:\/\//.test(href)) return href
  const url = new URL(href, `https://docs.local/${source}`)
  if (url.origin !== 'https://docs.local') return ''
  const path = url.pathname.slice(1).replace(/\/$/, '')
  const section = url.hash.slice(1)
  if (path === 'api/operations.md') {
    const service = services.find(name => name.toLowerCase() === section)
    return service ? `#api/${service}` : '#api'
  }
  if (path === 'README.md' && (!section || section === 'quick-start')) return '#docs'
  const page = routes.get(path)
  if (page) return `#${page}${section ? '/' + section : ''}`
  if (path === 'docs') return '#docs'
  if (path === 'api') return '#specification'
  if (path.startsWith('site/public/')) return `./${path.slice('site/public/'.length)}`
  const [directory, example] = path.split('/')
  if (directory === 'examples') return example ? `#${examples[example]}` : '#usage/examples'
  const file = /\.\w+$/.test(path) || path === 'LICENSE'
  return `${repo}/${file ? 'blob' : 'tree'}/main/${path}${url.hash}`
}

export function slug(heading: string) {
  return heading.toLowerCase().replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-')
}
