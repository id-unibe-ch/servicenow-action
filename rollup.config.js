// See: https://rollupjs.org/introduction/

import commonjs from '@rollup/plugin-commonjs'
import { nodeResolve } from '@rollup/plugin-node-resolve'

const config = [
  ['src/index.js', 'create/dist/index.js'],
  ['src/start.js', 'start/dist/index.js'],
  ['src/finish.js', 'finish/dist/index.js']
].map(([input, file]) => ({
  input,
  output: {
    esModule: true,
    file,
    format: 'es',
    sourcemap: true
  },
  plugins: [commonjs(), nodeResolve({ preferBuiltins: true })]
}))

export default config
