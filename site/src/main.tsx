import './lichess/connect'
import { render } from 'preact'
import './app/styles.css'
import { App } from './app/App'

render(<App />, document.getElementById('app')!)
