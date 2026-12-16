import { render } from 'preact'
import './app/styles.css'
import { OpeningFinder } from './features/opening/OpeningFinder'

render(<main>
  <div class="container">
    <div class="intro">
      <h1>Opening finder</h1>
      <p>Find ongoing games on Lichess TV that start with your moves.</p>
    </div>
    <OpeningFinder />
  </div>
</main>, document.getElementById('app')!)
