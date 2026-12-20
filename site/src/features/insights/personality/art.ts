import { designs } from './styles'

type Design = keyof typeof designs

async function loadPiece(name: Design) {
  const piece = new Image()
  piece.src = `./pieces/gioco/w${designs[name].piece}.svg`
  await piece.decode()
  return piece
}

export async function drawPiece(canvas: HTMLCanvasElement, name: Design) {
  const piece = await loadPiece(name)
  const { paper, ink } = designs[name]
  const ctx = canvas.getContext('2d')!
  ctx.save()
  ctx.scale(canvas.width / 360, canvas.height / 300)
  ctx.clearRect(0, 0, 360, 300)
  ctx.strokeStyle = ink
  ctx.lineWidth = 1
  for (let r = 111; r <= 151; r += 8) {
    ctx.globalAlpha = (158 - r) / 110
    ctx.beginPath()
    ctx.arc(180, 158, r, Math.PI * .88, Math.PI * 2.12)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.fillStyle = ink
  ctx.beginPath()
  ctx.arc(180, 158, 106, 0, Math.PI * 2)
  ctx.fill()

  const rows = [192, 204, 221, 246, 283, 340]
  const file = (x: number, y: number) => 180 + (x - .5) * (y - 137) * 1.24
  const fade = ctx.createLinearGradient(0, 0, 360, 0)
  fade.addColorStop(0, 'transparent')
  fade.addColorStop(.26, ink)
  fade.addColorStop(.74, ink)
  fade.addColorStop(1, 'transparent')
  ctx.fillStyle = paper
  ctx.fillRect(0, rows[0], 360, 120)
  ctx.fillStyle = fade
  for (let row = 1; row < rows.length; row++) {
    const y = rows[row - 1], bottom = rows[row]
    for (let x = -5; x <= 5; x++) {
      if ((x + row) % 2) continue
      ctx.beginPath()
      ctx.moveTo(file(x, y), y)
      ctx.lineTo(file(x + 1, y), y)
      ctx.lineTo(file(x + 1, bottom), bottom)
      ctx.lineTo(file(x, bottom), bottom)
      ctx.fill()
    }
  }
  ctx.fillStyle = ink
  ctx.beginPath()
  ctx.ellipse(180, 227, 64, 6, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.drawImage(piece, 91, 62, 178, 178)
  ctx.restore()
}

export async function savePersonality(player: string, name: Design, sample: string, detail: string) {
  await document.fonts.ready
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 630
  const ctx = canvas.getContext('2d')!
  const { paper, ink, description } = designs[name]
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, 1200, 630)
  const art = document.createElement('canvas')
  art.width = 1080
  art.height = 900
  await drawPiece(art, name)
  ctx.drawImage(art, 540, 60, 684, 570)
  ctx.fillStyle = ink
  ctx.font = '600 24px "JetBrains Mono", monospace'
  ctx.fillText('lichess-go  /  CHESS PERSONALITY', 60, 78)
  ctx.font = '550 32px Geist, sans-serif'
  ctx.fillText('@' + player, 60, 185, 510)
  ctx.font = '720 75px Geist, sans-serif'
  const titleWidth = ctx.measureText(name).width
  if (titleWidth > 530) ctx.font = `720 ${Math.floor(75 * 530 / titleWidth)}px Geist, sans-serif`
  ctx.fillText(name, 56, 274)
  ctx.font = '450 29px Geist, sans-serif'
  let line = '', y = 336
  for (const word of description.split(' ')) {
    if (ctx.measureText(line + word).width > 490) {
      ctx.fillText(line, 60, y)
      line = ''
      y += 38
    }
    line += word + ' '
  }
  ctx.fillText(line, 60, y)
  ctx.font = '550 24px Geist, sans-serif'
  ctx.fillText(detail, 60, 508, 500)
  ctx.font = '450 22px Geist, sans-serif'
  ctx.fillText(sample, 60, 554, 490)
  ctx.font = '450 16px Geist, sans-serif'
  ctx.fillText('Gioco by sadsnake1 · CC BY-NC-SA 4.0', 60, 599)
  const link = document.createElement('a')
  link.download = player + '-chess-personality.png'
  link.href = canvas.toDataURL()
  link.click()
}
