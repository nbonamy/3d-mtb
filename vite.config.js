import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  resolve: { dedupe: ['three'] },
  server: {
    fs: { allow: ['.', '../3d/engine'] },
    proxy: { '/3d-games/api': 'http://127.0.0.1:8787' },
  },
})
