// Vite's public close API, driven only by its parent's private stdin pipe.
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
import { createInterface } from 'node:readline'

const [root, port] = process.argv.slice(2)
const require = createRequire(join(root, 'package.json'))
const { createServer } = await import(pathToFileURL(require.resolve('vite')).href)
const dataDirectory = process.env.AQUASMART_LOCAL_DATA_DIR || join(root, '..', '.aquasmart')
const server = await createServer({ root, cacheDir: join(dataDirectory, 'vite-cache'),
  server: { host: '127.0.0.1', port: Number(port), strictPort: true } })
await server.listen()
server.printUrls()
const input = createInterface({ input: process.stdin })
let closing = false
async function stop() {
  if (closing) return
  closing = true
  await server.close()
  input.close()
  process.stdin.destroy()
  console.log('Vite: cierre gradual completado.')
}
input.on('line', line => { if (line.trim() === 'STOP') void stop() })
input.on('close', () => { void stop() })
