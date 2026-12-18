import knight from './quick-start-knight.webp'
import './knight.css'

function square(file: number, rank: number) {
  return { x: (file - rank) * 120, y: (file + rank - 2) * 38 }
}

const board = Array.from({ length: 16 }, (_, i) => {
  const file = i % 4
  const rank = Math.floor(i / 4)
  return { ...square(file, rank), light: (file + rank) % 2 === 0 }
})
const destination = square(2, 3)

export function Knight() {
  return <svg class="start-art" aria-hidden="true" viewBox="-486 -258 972 486">
    <defs>
      <radialGradient id="tile-slate" cx=".25" cy=".25" r=".8">
        <stop stop-color="#758fa4" /><stop offset="1" stop-color="#4e6375" />
      </radialGradient>
      <radialGradient id="tile-charcoal" cx=".25" cy=".25" r=".8">
        <stop stop-color="#35424c" /><stop offset="1" stop-color="#1c252b" />
      </radialGradient>
      <linearGradient id="tile-edge">
        <stop stop-color="#101a21" /><stop offset=".03" stop-color="#2b3944" /><stop offset=".48" stop-color="#192630" />
        <stop offset=".5" stop-color="#40515c" /><stop offset=".52" stop-color="#0c1922" />
        <stop offset=".97" stop-color="#12222b" /><stop offset="1" stop-color="#0a0f16" />
      </linearGradient>
      <linearGradient id="tile-rim" x2=".3" y2="1">
        <stop stop-color="#edf9ff" stop-opacity=".07" /><stop offset="1" stop-color="#c2e6f1" stop-opacity=".48" />
      </linearGradient>
      <path id="tile-top" d="M-115 -1.5 -5 -36.3Q0 -37.9 5 -36.3L115 -1.5Q120 0 115 1.5L5 36.3Q0 37.9 -5 36.3L-115 1.5Q-120 0 -115 -1.5Z" />
      <path id="tile-side" d="M-118 0V19Q-118 23 -114 24L-5 58Q0 60 5 58L114 24Q118 23 118 19V0Z" />
      <g id="tile">
        <use href="#tile-side" />
        <use href="#tile-side" fill="url(#tile-edge)" opacity=".72" />
        <use href="#tile-top" y="2" fill="#10181c" />
        <use href="#tile-top" stroke="url(#tile-rim)" />
      </g>
      <radialGradient id="tile-teal">
        <stop stop-color="#08777d" /><stop offset=".7" stop-color="#37bcb6" /><stop offset="1" stop-color="#88fff6" />
      </radialGradient>
      <radialGradient id="tile-glow">
        <stop stop-color="#15ffed" stop-opacity=".55" /><stop offset="1" stop-color="#15ffed" stop-opacity="0" />
      </radialGradient>
      <g id="lit-tile">
        <ellipse rx="186" ry="65" fill="url(#tile-glow)" />
        <use href="#tile-top" fill="url(#tile-teal)" stroke="#baffff" />
      </g>
      <clipPath id="board-surface">
        <path d="M-478 38V59L0 211 478 59V38L0 -114Z" />
      </clipPath>
      <radialGradient id="piece-shadow">
        <stop stop-color="#032328" /><stop offset=".74" stop-color="#011419" stop-opacity=".72" />
        <stop offset="1" stop-color="#021317" stop-opacity="0" />
      </radialGradient>
      <clipPath id="knight-outline">
        <path d="M340 0H610V182L576 242Q569 254 553 277Q542 289 542 294
          C558 300 558 313 550 320Q549 328 563 336C579 344 575 360 577 370Q580 373 579 388
          C575 432 367 433 366 388V375L369 370C369 353 368 344 384 335Q396 328 396 320
          C388 313 388 300 402 295L392 257C394 252 425 222 443 190L340 206Z" />
      </clipPath>
    </defs>
    <path d="M0 -113 477 38 0 189 -477 38Z" fill="#10181c" />
    {board.map(({ x, y, light }) =>
      <use key={`${x},${y}`} href="#tile" x={x} y={y} fill={light ? 'url(#tile-slate)' : 'url(#tile-charcoal)'} />)}
    <g class="knight-turn" style={{ '--dx': `${destination.x}px`, '--dy': `${destination.y}px` }}>
      <g clip-path="url(#board-surface)">
        <use class="knight-from" href="#lit-tile" />
        <use class="knight-to" href="#lit-tile" {...destination} opacity="0" />
      </g>
      <g class="knight-move">
        <g class="knight-shadow" fill="url(#piece-shadow)">
          <ellipse cx="27" cy="-4" rx="102" ry="25" opacity=".38" />
          <ellipse cy="1" rx="75" ry="24" />
        </g>
        <g class="knight-piece">
          <image href={knight} width="960" height="562" clip-path="url(#knight-outline)"
            transform="scale(.56) translate(-473 -388)" />
        </g>
      </g>
    </g>
  </svg>
}
