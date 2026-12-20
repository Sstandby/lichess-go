import { ArrowRight, Download } from 'lucide-preact'
import { dna, rate } from './style'
import { saveCard } from './card'
import { Meter, type Report } from './shared'
import { evidence } from './personality/styles'
import { minimumSacrifices } from './brilliance/analysis'

function Radar({ traits }: { traits: ReturnType<typeof dna>['traits'] }) {
  function point(i: number, distance: number) {
    const angle = i * Math.PI / 3
    return [180 + distance * Math.sin(angle), 132 - distance * Math.cos(angle)]
  }
  const polygon = (r: number) => traits.map((_, i) => point(i, r)).join(' ')
  return <svg class="ins-radar" viewBox="0 0 360 266" aria-hidden="true">
    {['20','40','60','80','100'].map(r => <polygon key={r} points={polygon(+r)} stroke="currentColor" fill="none" />)}
    {traits.map(({ name }, i) => {
      const [x, y] = point(i, 100)
      return <line key={name} x1="180" y1="132" x2={x} y2={y} stroke="currentColor" />
    })}
    {traits.every(t => t.score != null) && <polygon points={traits.map((t, i) => point(i, t.score!)).join(' ')}
      fill="var(--accent)" fill-opacity=".2" stroke="var(--accent)" stroke-width="2" />}
    {traits.map(({ name, score }, i) => {
      const [x, y] = point(i, score ?? 0)
      const [tx, ty] = point(i, i % 3 ? 112 : 119)
      return <g key={name}>
        {score != null && <circle cx={x} cy={y} r="4" fill="var(--accent)" stroke="var(--surface)" />}
        <text x={tx} y={ty + 4} text-anchor={i % 3 === 0 ? 'middle' : i < 3 ? 'start' : 'end'}>{name}</text>
      </g>
    })}
  </svg>
}

export function DNA(report: Report) {
  const { role, traits } = dna(report.games, report.reviews)
  return <>
    <div class="ins-hero">
      <div>
        <div class="ins-kicker">Chess DNA</div>
        <h2>{role?.name ?? 'Mixed style'}</h2>
        <p>{role ? `You ${role.rule} in ${evidence(role)}.`
          : 'No single pattern stands out yet. Try a larger sample to see which habits persist.'}</p>
        <div class="dna-actions">
          <button class="secondary" onClick={() => saveCard(report)}><Download />Save card</button>
          <button class="secondary" onClick={() => report.show('personality')}>Personality <ArrowRight /></button>
        </div>
      </div>
      <Radar traits={traits} />
    </div>
    <div class="ins-heading"><h3>Playing tendencies</h3><small>Select a trait for its formula</small></div>
    <div class="ins-traits">
      {traits.map(({ name, n, d, rule, score }) => <details key={name}>
        <summary><span>{name}</span><Meter value={score} /><b>{rate(score)}</b></summary>
        <p>{rule} {d ? `${n} of ${d} eligible games.` : 'No eligible games.'}</p>
      </details>)}
    </div>
    <details class="ins-note"><summary>How the style is chosen</summary>
      <p>The six base styles need five observations and two matches. We choose the highest ratio to its threshold.
        These descriptive labels depend on the sample and do not measure skill.</p>
      <p>Gambler 8% material offers with check · Survivor 25% saves from −3 · Speedrunner 50% instant moves
        with time to spare · Architect 20% quiet first ten moves · Fortress 45% saves from −1 ·
        Assassin 28% wins with a checking capture.</p>
      <p>Scan all accepted sacrifices in Brilliant moves. With at least {minimumSacrifices} checks, your advantage
        and blunder rates can override the base style. See Chess personality for the breakdown.</p>
    </details>
  </>
}
