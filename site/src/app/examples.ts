import { lazy } from 'preact/compat'
import archive from '../../../examples/insights/archive.go?raw'
import { ChartNoAxesCombined } from 'lucide-preact'
import type { ComponentType } from 'preact'
import { Bot, ChessKnight, Globe, MessageSquare, Puzzle, UserRound } from 'lucide-preact'
import wins from '../../../examples/titledwins/scan.go?raw'
import opening from '../../../examples/opening/search.go?raw'
import discord from '../../../examples/discord/main.go?raw'
import { version } from './project'
import config from '../../../examples/bot/config.go?raw'
import bot from '../../../examples/bot/main.go?raw'
import web from '../../../examples/web/profile.go?raw'
import review from '../../../examples/practice/review.go?raw'
import signals from '../../../examples/practice/signals.go?raw'
import readme from '../../../README.md?raw'
import { OpeningFinder } from '../features/opening/OpeningFinder'
import { DailyPuzzle } from '../features/puzzle/DailyPuzzle'
import { PlayerLookup } from '../features/player/PlayerLookup'

export const dailyProgram = readme.match(/^```go\r?\n([\s\S]*?)^```/m)?.[1] ?? ''

interface SourceFile {
  path: string
  code: string
  label?: string
}

interface Instructions {
  setup: string
  command: string
  steps: string[]
  methods: string[]
  guide: { name: string, href: string }
}

export type Example = {
  id: string
  name: string
  description: string
  keywords: string
  Icon: typeof ChessKnight
  source: SourceFile & { related?: SourceFile[] }
} & ({ Content: ComponentType } | { instructions: Instructions })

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
    id: 'insights', name: 'Chess insights', Icon: ChartNoAxesCombined, Content: lazy(() => import('../features/insights/Insights')),
    description: 'Explore your playing habits across recent games or your entire standard chess history.',
    keywords: 'style dna personality brilliant moves sacrifices sons of tal blunders the blunderfather stockfish weaknesses variations eco heatmap tilt openings clock nemesis tactics training blind spots progress masters',
    source: { path: 'examples/insights/archive.go', code: archive },
  },
  {
    id: 'puzzle', name: 'Daily puzzle', Icon: Puzzle, Content: DailyPuzzle,
    description: 'Solve today’s puzzle or find one based on a player’s recent games.',
    keywords: 'training tactics recommendations practice mistakes',
    source: {
      label: 'Daily puzzle', path: 'main.go', code: dailyProgram,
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
    source: {
      label: 'main.go', path: 'examples/bot/main.go', code: bot,
      related: [{ label: 'config.go', path: 'examples/bot/config.go', code: config }],
    },
    instructions: {
      setup: 'Use an existing bot account. Set LICHESS_TOKEN in your environment or in a private .env file in the working directory. The token needs the bot:play scope.',
      command: `go run github.com/Sstandby/lichess-go/examples/bot@${version}`,
      steps: [
        'The observer prints challenges and game events without accepting challenges or playing moves. Opening the stream disconnects any previous event listener for this token.',
        'To follow one game, set LICHESS_GAME_ID to its ID before starting the command. Press Ctrl+C to close the stream.',
        'Keep main.go and config.go together if you adapt this example. The configuration loader uses github.com/joho/godotenv to read the optional .env file.',
      ],
      methods: ['Bot.Events', 'Bot.StreamGame'],
      guide: { name: 'Bot setup and tokens', href: '#streaming/a-bots-event-loop' },
    },
  },
  {
    id: 'discord', name: 'Discord profile', Icon: MessageSquare,
    description: 'Format a public Lichess profile for a Discord command.',
    keywords: 'bot command',
    source: { path: 'examples/discord/main.go', code: discord },
    instructions: {
      setup: 'Pass a Lichess username to preview the Markdown reply in your terminal. This example reads a public profile and needs no credentials.',
      command: `go run github.com/Sstandby/lichess-go/examples/discord@${version} thibault`,
      steps: [
        'Replace thibault with a username. The command prints the player’s name, rapid rating and profile link. It handles players who haven’t played rapid yet.',
        'In a Discord bot, create one client at startup. Pass the command context, the client and the username to profile, then send the returned string as your reply.',
      ],
      methods: ['Users.Get'],
      guide: { name: 'Handling errors', href: '#errors/inspect-an-error' },
    },
  },
  {
    id: 'web', name: 'Web profiles', Icon: Globe,
    description: 'Serve the signed-in player’s profile from a Go HTTP handler.',
    keywords: 'oauth login account http',
    source: { path: 'examples/web/profile.go', code: web },
    instructions: {
      setup: 'After installing the SDK in a Go module, run the handler tests. They use a local test server and require no Lichess credentials.',
      command: 'go test github.com/Sstandby/lichess-go/examples/web',
      steps: [
        'Import github.com/Sstandby/lichess-go/examples/web. Create a shared client at startup and pass in a tokenFor function that reads the current user’s token from a server-side session.',
        'Mount the handler with mux.Handle("GET /profile", web.Profile(base, tokenFor)). It returns the account ID and username as JSON. Guests receive HTTP 401.',
        'Pass the incoming request context through the handler so a disconnected browser cancels the upstream request.',
      ],
      methods: ['Account.Me', 'OAuth.Token'],
      guide: { name: 'Browser sign-in', href: '#authentication/browser-sign-in' },
    },
  },
]
