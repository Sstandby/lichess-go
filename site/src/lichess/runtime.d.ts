declare module '*wasm_exec.js'

declare class Go {
  importObject: WebAssembly.Imports
  run(instance: WebAssembly.Instance): Promise<void>
}

declare function lichessGo(example: string, input: string, options: string, resolve: (data: string) => void,
  reject: (message: string) => void, signal?: AbortSignal, progress?: (data: string) => void): void
