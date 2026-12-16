import type { ComponentType } from 'preact'
import { Bot, ChessKnight, Globe, MessageSquare, Puzzle, UserRound } from 'lucide-preact'
import wins from '../../../examples/titledwins/scan.go?raw'
import opening from '../../../examples/opening/search.go?raw'
import discord from '../../../examples/discord/main.go?raw'
import bot from '../../../examples/bot/main.go?raw'
import web from '../../../examples/web/profile.go?raw'
import review from '../../../examples/practice/review.go?raw'
import signals from '../../../examples/practice/signals.go?raw'
import readme from '../../../README.md?raw'
import { OpeningFinder } from '../features/opening/OpeningFinder'
import { DailyPuzzle } from '../features/puzzle/DailyPuzzle'
import { PlayerLookup } from '../features/player/PlayerLookup'

const puzzle = readme.match(/^```go\r?\n([\s\S]*?)^```/m)?.[1] ?? ''

interface SourceFile {
  path: string
  code: string
  label?: string
}

export type Example = {
  id: string
  name: string
  description: string
  keywords: string
  Icon: typeof ChessKnight
  source: SourceFile & { related?: SourceFile[] }
} & ({ Content: ComponentType } | { guide: { text: string, command: string } })

export const examples: Example[] = [
  {
    id: 'opening', name: 'Opening finder', Icon: ChessKnight, Content: OpeningFinder,
    description: 'Find ongoing games on Lichess TV that start with your moves.',
    keywords: 'pgn san tv games live',
    source: { path: 'examples/opening/search.go', code: opening },
  },
  {
    id: 'player', name: 'Player lookup', Icon: UserRound, Content: PlayerLookup,
    description: 'Explore ratings, results and victories against titled players on Lichess.',
    keywords: 'user profile rating titled wins gm history',
    source: { path: 'examples/titledwins/scan.go', code: wins },
  },
  {
    id: 'puzzle', name: 'Daily puzzle', Icon: Puzzle, Content: DailyPuzzle,
    description: 'Solve today’s puzzle or find one based on a player’s recent games.',
    keywords: 'training tactics recommendations practice mistakes',
    source: {
      label: 'Daily puzzle', path: 'README.md', code: puzzle,
      related: [
        { label: 'Game review', path: 'examples/practice/review.go', code: review },
        { label: 'Theme selection', path: 'examples/practice/signals.go', code: signals },
      ],
    },
  },
  {
    id: 'bot', name: 'Bot events', Icon: Bot,
    description: 'Listen for challenges and game updates from a bot account.',
    keywords: 'stream challenges',
    source: { path: 'examples/bot/main.go', code: bot },
    guide: {
      text: 'In the repository root, set LICHESS_TOKEN in your local .env file with the bot:play scope. Optionally set LICHESS_GAME_ID to watch one game. The observer only reads events.',
      command: 'go run ./examples/bot',
    },
  },
  {
    id: 'discord', name: 'Discord profile', Icon: MessageSquare,
    description: 'Format a public Lichess profile for a Discord command.',
    keywords: 'bot command',
    source: { path: 'examples/discord/main.go', code: discord },
    guide: {
      text: 'Run this command from the repository root to preview the Markdown reply for a username. Pass your command argument to profile in your Discord handler.',
      command: 'go run ./examples/discord thibault',
    },
  },
  {
    id: 'web', name: 'Web profiles', Icon: Globe,
    description: 'Serve the signed-in player’s profile from a Go HTTP handler.',
    keywords: 'oauth login account http',
    source: { path: 'examples/web/profile.go', code: web },
    guide: {
      text: 'Mount Profile on your server and look up the OAuth token in the current session. Keep the token on the server. Run the handler tests from the repository root.',
      command: 'go test ./examples/web',
    },
  },
]

export function currentPage() {
  return examples.find(page => page.id === location.hash.slice(1).split('?')[0]) ?? examples[0]
}

export function groupName(page: Example) {
  return 'Content' in page ? 'Playground' : 'Go examples'
}
