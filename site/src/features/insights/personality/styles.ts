import type { dna } from '../style.ts'

export type Role = NonNullable<ReturnType<typeof dna>['role']>
type Theme = { piece: string, paper: string, ink: string, description: string }

export const designs: Record<Role['name'] | 'Mixed style', Theme> = {
  'Sons of Tal': {
    piece: 'N', paper: '#ffb17f', ink: '#431c23',
    description: 'You see a way through the defense where others see a hanging piece.',
  },
  'The Blunderfather': {
    piece: 'K', paper: '#ff9987', ink: '#49182d',
    description: 'You keep making offers your opponents can’t refuse.',
  },
  'The Survivor': {
    piece: 'K', paper: '#94e1cf', ink: '#103235',
    description: 'Even when a position looks lost, you keep finding ways to save the game.',
  },
  'The Gambler': {
    piece: 'N', paper: '#e4b5f7', ink: '#341949',
    description: 'You give up material to keep the initiative and the king under fire.',
  },
  'The Speedrunner': {
    piece: 'P', paper: '#aadaff', ink: '#162c51',
    description: 'You trust your first read of a position, even with time to spare.',
  },
  'The Architect': {
    piece: 'B', paper: '#efd194', ink: '#413022',
    description: 'You build your position patiently before making the first capture.',
  },
  'The Fortress': {
    piece: 'R', paper: '#bdc5fa', ink: '#20254c',
    description: 'You make small advantages hard for your opponents to convert.',
  },
  'The Assassin': {
    piece: 'Q', paper: '#f5a5aa', ink: '#45152d',
    description: 'Your wins often feature a capture that also puts the king in check.',
  },
  'Mixed style': {
    piece: 'N', paper: '#b4e1e5', ink: '#153038',
    description: 'No single pattern stands out in these games. Try a larger selection.',
  },
}

export function evidence(role: Role) {
  const unit = role.name === 'Sons of Tal' || role.name === 'The Blunderfather' ? 'sacrifices'
    : role.name === 'The Speedrunner' ? 'moves' : 'games'
  return `${role.n} of ${role.d} ${unit}`
}

export function sacrificeRate({ n, d, threshold }: Role) {
  if (!d) return '—'
  const percent = 100 * n / d
  const rounded = +percent.toFixed(1)
  if (percent < threshold && rounded === threshold) return '<' + threshold + '%'
  if (n && !rounded) return '<0.1%'
  return rounded + '%'
}

export const captions: Record<Role['name'], string> = {
  'Sons of Tal': 'Advantage',
  'The Blunderfather': 'Blunders',
  'The Survivor': 'Games saved from −3',
  'The Gambler': 'Sacrifices with check',
  'The Speedrunner': 'Instant moves',
  'The Architect': 'Quiet openings',
  'The Fortress': 'Games saved from −1',
  'The Assassin': 'Wins with a checking capture',
}
