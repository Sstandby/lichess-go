import { BookOpen, CodeXml, FileJson, KeyRound, Radio, Timer, GitPullRequest, PanelsTopLeft } from 'lucide-preact'
import type { sources } from './links'

interface Guide {
  id: keyof typeof sources | 'docs'
  name: string
  group: 'Documentation' | 'Guides' | 'Project'
  Icon: typeof BookOpen
  keywords: string
}

export const guides = [
  { id: 'docs', name: 'Quick start', group: 'Documentation', Icon: BookOpen, keywords: 'install setup go get getting started module main.go' },
  { id: 'usage', name: 'Using the client', group: 'Documentation', Icon: CodeXml, keywords: 'examples service SDK options sessions' },
  { id: 'authentication', name: 'Authentication', group: 'Guides', Icon: KeyRound, keywords: 'oauth sign in pkce token account credentials login sessions' },
  { id: 'streaming', name: 'Streaming', group: 'Guides', Icon: Radio, keywords: 'NDJSON PGN games archives streams bot events .env seeks challenges' },
  { id: 'errors', name: 'Errors & rate limits', group: 'Guides', Icon: Timer, keywords: 'timeout errors retry 429 deadline context cooldown replicas' },
  { id: 'playground', name: 'Playground guide', group: 'Project', Icon: PanelsTopLeft, keywords: 'examples local site wasm' },
  { id: 'contributing', name: 'Contributing', group: 'Project', Icon: GitPullRequest, keywords: 'tests layout code generator development' },
  { id: 'specification', name: 'OpenAPI snapshot', group: 'Project', Icon: FileJson, keywords: 'specification yaml license' },
] as const satisfies readonly Guide[]

export type GuidePage = (typeof guides)[number]
