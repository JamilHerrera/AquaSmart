import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'

export default defineConfig(({ mode }) => {
  const laboratory = mode === 'arjs-lab' ? 'arjs' : mode === 'aruco-lab' ? 'aruco' : null
  return {
    root: laboratory ? `labs/${laboratory}` : '.',
    plugins: [react(), {
      name: 'js-aruco2-local-esm-bridge',
      enforce: 'pre',
      transform(source, id) {
        const file = id.split('?')[0].replaceAll('\\', '/').match(/\/node_modules\/js-aruco2\/src\/(aruco|cv|posit1|svd)\.js$/)?.[1]
        if (!file) return
        const symbol = { aruco: 'AR', cv: 'CV', posit1: 'POS', svd: 'SVD' }[file]!
        const declaration = `this.${symbol} = ${symbol};`
        if (!source.includes(declaration)) this.error('js-aruco2 entry point changed; review the pinned compatibility bridge')
        return source.replace(declaration, `export { ${symbol} }; export default { ${symbol} };`)
          .replace("var CV = this.CV || require('./cv').CV;", "import { CV } from './cv.js';")
          .replace("var SVD = this.SVD || require('./svd').SVD;", "import { SVD } from './svd.js';")
      },
    } satisfies Plugin, ...(!laboratory ? [{
      name: 'exclude-experimental-recognition',
      generateBundle() {
        const forbidden = /(?:@ar-js-org|artoolkit|\/axios\/|\/labs\/)/i
        for (const id of this.getModuleIds()) {
          if (forbidden.test(id.replaceAll('\\', '/'))) this.error('Experimental recognition entered the production dependency graph')
        }
        this.emitFile({ type: 'asset', fileName: 'build-integrity.json', source: JSON.stringify({ arjsIncluded: false, arucoExperimental: true }) })
      },
    } satisfies Plugin] : [])],
    build: laboratory ? { outDir: `../../dist-labs/${laboratory}`, emptyOutDir: true } : {
      rollupOptions: { input: { app: 'index.html', portal: 'portal.html' } },
    },
    server: { fs: { allow: [laboratory ? '../..' : '.'] } },
    optimizeDeps: { exclude: ['js-aruco2', 'js-aruco2/src/posit1.js'] },
    test: { environment: 'jsdom', clearMocks: true },
  }
})
