import type { Report } from './shared'
import { dna, rate } from './style'

export function saveCard({ player, games, speed, group, reviews }: Report) {
  const { role, traits } = dna(games, reviews)
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 720
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#101719'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  function text(label: string, x: number, y: number, font: string, color: string) {
    ctx.fillStyle = color
    ctx.font = font + ' Geist, sans-serif'
    ctx.fillText(label, x, y)
  }
  text('lichess-go   /   Chess DNA', 70, 84, '600 32px', '#74dfda')
  text('@' + player, 70, 172, '600 48px', '#eef5f5')
  text(`${games.length} ${speed === 'all' ? 'standard' : speed} games   ·   ${group}`, 70, 220, '400 28px', '#b5c5cd')
  text(role?.name ?? 'Mixed style', 70, 330, '600 57px', '#eef5f5')
  text('sstandby.github.io/lichess-go', 70, 655, '400 26px', '#9bb2ba')
  traits.forEach(({ name, score }, i) => {
    const y = 90 + i * 103
    text(name, 640, y, '500 30px', '#eef5f5')
    text(rate(score), 1040, y, '500 30px', '#74dfda')
    ctx.fillStyle = '#27393d'
    ctx.fillRect(640, y + 20, 490, 12)
    ctx.fillStyle = '#74dfda'
    ctx.fillRect(640, y + 20, 4.9 * (score ?? 0), 12)
  })
  const link = document.createElement('a')
  link.download = player + '-chess-dna.png'
  link.href = canvas.toDataURL()
  link.click()
}
