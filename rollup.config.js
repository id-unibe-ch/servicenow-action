// See: https://rollupjs.org/introduction/

import commonjs from '@rollup/plugin-commonjs'
import { nodeResolve } from '@rollup/plugin-node-resolve'

const finalNewline = {
  name: 'final-newline',
  generateBundle(_, bundle) {
    for (const asset of Object.values(bundle)) {
      if (asset.type === 'asset' && asset.fileName.endsWith('.map')) {
        const source = asset.source.toString()
        if (!source.endsWith('\n')) asset.source = `${source}\n`
      }
    }
  }
}

const config = [
  ['src/index.js', 'create/dist/index.js'],
  ['src/start.js', 'start/dist/index.js'],
  ['src/finish.js', 'finish/dist/index.js'],
  ['src/transition-entry.js', 'transition/dist/index.js']
].map(([input, file]) => ({
  input,
  output: {
    esModule: true,
    file,
    format: 'es',
    sourcemap: true
  },
  plugins: [commonjs(), nodeResolve({ preferBuiltins: true }), finalNewline]
}))

export default config
