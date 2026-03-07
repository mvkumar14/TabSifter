import { defineConfig } from 'vite'
import { resolve } from 'path'
import { fileURLToPath } from 'url'

// ESM workaround: vite.config.ts runs as ESM (no __dirname global), so we
// reconstruct it from import.meta.url via the WHATWG URL API.
const __dirname = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  base: './',  // relative paths in built HTML — required for moz-extension:// URL scheme
  build: {
    rollupOptions: {
      input: {
        background: resolve(__dirname, 'src/background.ts'),
        workspace: resolve(__dirname, 'workspace.html'),
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name].js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
    outDir: 'dist',
    emptyOutDir: true,
  },
  resolve: {
    alias: { '@': resolve(__dirname, 'src') },
  },
})
