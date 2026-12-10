import { resolve } from 'path'
import { defineConfig } from 'vite'
import pkg from './package.json'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  build: {
    lib: {
      entry: {
        'web-test-helpers': resolve(__dirname, 'src/index.ts'),
        'web-test-helpers/setup': resolve(__dirname, 'src/setup.ts')
      },
      formats: ['es']
    },
    rolldownOptions: {
      external: [...Object.keys(pkg.dependencies), ...Object.keys(pkg.peerDependencies)]
    }
  },
  plugins: [vue()]
})
