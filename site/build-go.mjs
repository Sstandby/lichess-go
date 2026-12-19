import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const root = execFileSync('go', ['env', 'GOROOT'], { encoding: 'utf8' }).trim()
const wasm = existsSync(join(root, 'lib/wasm/wasm_exec.js')) ? 'lib/wasm' : 'misc/wasm'
mkdirSync('generated', { recursive: true })
copyFileSync(join(root, wasm, 'wasm_exec.js'), 'generated/wasm_exec.js')

execFileSync('go', ['build', '-trimpath', '-ldflags=-s -w', '-o', 'generated/client.wasm', './cmd/playground'], {
  env: { ...process.env, GOOS: 'js', GOARCH: 'wasm' },
  stdio: 'inherit',
})
writeFileSync('generated/client.wasm.gz', gzipSync(readFileSync('generated/client.wasm')))

const { dependencies } = JSON.parse(readFileSync('package.json', 'utf8'))
const licenses = {
  "Stockfish.js 19.0.2 (GPL-3.0) — source and build instructions at https://github.com/nmrugg/stockfish.js/tree/v19.0.2": "node_modules/stockfish/Copying.txt",
  'lichess-go': '../LICENSE',
  'Go runtime': 'GO-LICENSE',
  'Chess pieces': 'public/pieces/gioco/README.txt',
  ...Object.fromEntries(Object.keys(dependencies).map(name => [name, `node_modules/${name}/LICENSE`])),
}
writeFileSync('public/licenses.txt', Object.entries(licenses)
  .map(([name, file]) => `${name}\n\n${readFileSync(file, 'utf8')}`).join('\n\n'))

mkdirSync('public/stockfish', { recursive: true })
for (const ext of ['js', 'wasm']) {
  const file = `stockfish-19-lite-single.${ext}`
  copyFileSync(`node_modules/stockfish/bin/${file}`, `public/stockfish/${file}`)
}
