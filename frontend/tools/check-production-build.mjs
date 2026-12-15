import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
async function inspect(directory) {
  for (const item of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, item.name)
    if (item.isDirectory()) { await inspect(path); continue }
    if (/ar-assets|ar\.html|ARToolkit|axios/i.test(item.name)) throw Error('Experimental asset in production distribution')
    if (/\.(js|html)$/.test(item.name) && /ArToolkitContext|ARToolkit|AxiosError|axios\/1\.13/.test(await readFile(path, 'utf8'))) throw Error('AR.js or Axios found in production artifact')
  }
}
await inspect(fileURLToPath(new URL('../dist', import.meta.url)))
console.log('Producción: grafo y artefactos sin AR.js, ARToolKit ni Axios. ArUco experimental autorizado.')
