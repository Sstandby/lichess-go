import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { ArrowRight, Check, ChevronRight, Download, Gem } from 'lucide-preact'
import type { Report } from '../shared'
import { dna } from '../style'
import { blunderDrop, minimumSacrifices } from '../brilliance/analysis'
import { drawPiece, savePersonality } from './art'
import { designs, evidence, captions, sacrificeRate } from './styles'
import './personality.css'

function SacrificeStats({ stats, show }: { stats: ReturnType<typeof dna>['sacrifices'], show: Report['show'] }) {
  const { total, checked, role, patterns } = stats
  const remaining = total - checked
  return <section class="sacrifice-stats" aria-label="Sacrifice outcomes">
    <div class="ins-heading">
      <h3>Sacrifices <small>{total ? `${checked} / ${total} checked` : 'No candidates'}</small></h3>
      <button class="secondary" onClick={() => show('brilliants')}>
        <Gem />{remaining ? 'Check sacrifices' : total ? 'Review moves' : 'View criteria'}<ArrowRight />
      </button>
    </div>
    <div class="sacrifice-rates">
      {patterns.map(pattern => {
        const { name, n, threshold } = pattern
        const design = designs[name]
        const percent = checked ? 100 * n / checked : 0
        const tal = name === 'Sons of Tal'
        return <div key={name} class={tal ? 'tal-rate' : 'blunder-rate'}>
          <div class="sacrifice-heading">
            <img src={`./pieces/gioco/w${design.piece}.svg`} style={{ background: design.paper }} alt="" />
            <b>{name}</b>
            {role === pattern && <Check aria-label="Earned" />}
            <strong>{sacrificeRate(pattern)}</strong>
          </div>
          <div class="sacrifice-meter" aria-hidden="true">
            <i style={{ width: percent + '%' }} /><span style={{ left: threshold + '%' }} />
          </div>
          <div class="sacrifice-label">
            <span>{captions[name]}{checked > 0 && ` · ${n} of ${checked}`}</span>
            <small>≥ {threshold}%</small>
          </div>
        </div>
      })}
    </div>
    <p>{total < minimumSacrifices ? `These styles need at least ${minimumSacrifices} accepted sacrifices. Try a larger selection.`
      : remaining ? `Check all ${total} sacrifices to see if either style fits.${checked ? ' Rates include only checked moves.' : ''}`
      : role ? `${role.name} earned. Review the moves to see how each sacrifice played out.`
      : 'Neither threshold was reached. Your playing style comes from the patterns below.'}</p>
  </section>
}

export function Personality({ player, games, speed, group, reviews, show }: Report) {
  const { role, roles, sacrifices } = useMemo(() => dna(games, reviews), [games, reviews])
  const name = role?.name ?? 'Mixed style'
  const design = designs[name]
  const art = useRef<HTMLCanvasElement>(null)
  const [error, setError] = useState(false)
  const [pending, setPending] = useState(false)
  const sample = `${games.length} ${speed === 'all' ? 'standard' : speed} games · ${group}`

  useEffect(() => {
    void drawPiece(art.current!, name).catch(() => setError(true))
  }, [name])

  async function download() {
    setPending(true)
    setError(false)
    try {
      const rate = sacrifices.role ? sacrificeRate(sacrifices.role) + ' ' : ''
      const detail = role ? rate + captions[role.name] + ' · ' + evidence(role) : ''
      await savePersonality(player, name, sample, detail)
    } catch {
      setError(true)
    } finally {
      setPending(false)
    }
  }

  return <>
    <div class="personality-title">
      <h2>Chess personality</h2>
      <button class="secondary" disabled={pending} onClick={download}><Download />Save card</button>
    </div>
    <div class="personality-art" style={{ color: design.ink, backgroundColor: design.paper }}>
      <div>
        <span>@{player}</span>
        <h3 class={name === 'The Blunderfather' ? 'long-title' : ''}>{name}</h3>
        <p>{design.description}</p>
        <small>{sample}</small>
      </div>
      <canvas ref={art} width="1080" height="900" aria-hidden="true" />
    </div>
    {error && <p role="alert">Could not load the card artwork. Check your connection and try again.</p>}
    {role && <p class="personality-evidence">You {role.rule} in <b>{evidence(role)}</b>.</p>}
    <SacrificeStats stats={sacrifices} show={show} />
    <div class="ins-heading"><h3>Playing styles</h3><small>Expand a style to see its rule</small></div>
    <div class="pattern-list">
      {roles.map(r => <details key={r.name}>
        <summary>
          <ChevronRight /><b>{r.name}</b>
          <span>{r.d ? evidence(r) : 'No data'}</span>
          {r.earned && <Check class="positive" aria-label="Matched" />}
        </summary>
        <p>{designs[r.name].description} The threshold is {r.threshold}%.
          {r.d ? ` You ${r.rule} in ${evidence(r)}.` : ' No eligible observations in this selection.'}
          {!r.eligible && ' This pattern needs five observations.'}</p>
      </details>)}
    </div>
    <details class="ins-note">
      <summary>How your personality is chosen</summary>
      <p>Each base style requires at least five observations and two matches.
        The style furthest above its threshold in relative terms wins.
        These labels describe the selected games and can change with your filters.</p>
      <p>Each accepted sacrifice counts once, even if several occur in the same game.
        Finish the scan with at least {minimumSacrifices} sacrifices for either special style to take priority.</p>
      <p>Sons of Tal honors Mikhail Tal. A sacrifice counts toward it if Stockfish sees at least +1.00 or
        a forced mate in your favor against best defense. The move can qualify without earning a brilliant.</p>
      <p>If the move costs at least {blunderDrop} percentage points in estimated winning chances,
        it counts only as a blunder. The Blunderfather takes priority if you reach both thresholds.</p>
    </details>
  </>
}
