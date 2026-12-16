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
  'lichess-go': '../LICENSE',
  'Go runtime': 'GO-LICENSE',
  'Chess pieces': 'public/pieces/gioco/README.txt',
  ...Object.fromEntries(Object.keys(dependencies).map(name => [name, `node_modules/${name}/LICENSE`])),
}
writeFileSync('public/licenses.txt', Object.entries(licenses)
  .map(([name, file]) => `${name}\n\n${readFileSync(file, 'utf8')}`).join('\n\n'))
