import { guides, type GuidePage } from '../features/docs/catalog'
import { Braces } from 'lucide-preact'
import { examples, type Example } from './examples'

export const reference = {
  id: 'api', name: 'API reference', group: 'Documentation', Icon: Braces,
  keywords: 'endpoints services operations scopes methods',
} as const

export type Page = Example | GuidePage | typeof reference
export const pages: Page[] = [...examples, ...guides, reference]

export function groupName(page: Page) {
  if ('group' in page) return page.group
  return 'Content' in page ? 'Playground' : 'Go examples'
}

export function currentRoute() {
  const [id, section = ''] = location.hash.slice(1).split('?')[0].split('/')
  return { page: pages.find(page => page.id === id) ?? examples[0], section }
}
