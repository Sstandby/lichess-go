import '../../generated/wasm_exec.js'
import clientURL from '../../generated/client.wasm.gz?url'

async function start() {
  const response = await fetch(clientURL)
  if (!response.ok) throw new Error('Missing WebAssembly module')
  const bytes = new Uint8Array(await response.arrayBuffer())
  // A static host may have already applied Content-Encoding: gzip.
  const wasm = bytes[0] === 0x1f
    ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    : bytes.buffer
  const go = new Go()
  const { instance } = await WebAssembly.instantiate(wasm, go.importObject)
  void go.run(instance)
}

let ready: Promise<void> | undefined

type Operation = 'opening' | 'player' | 'ratings' | 'puzzle' | 'review' | 'wins'
  | 'archive' | 'cloud' | 'peers' | 'masters' | 'connect' | 'connected' | 'callback' | 'disconnect'

export async function request<T>(example: Operation, input = '', options = '',
  signal?: AbortSignal, progress?: (data: string) => void): Promise<T> {
  try {
    await (ready ??= start())
  } catch {
    ready = undefined
    throw new Error('Could not load the Go client. Check your connection and browser support for WebAssembly.')
  }
  signal?.throwIfAborted()
  const data = await new Promise<string>((resolve, reject) => {
    lichessGo(example, input, options, resolve, message => reject(new Error(message)), signal, progress)
  })
  return JSON.parse(data)
}
