import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Static build. BASE can be overridden for other hosts (e.g. BASE=/ npm run build).
export default defineConfig({
  base: process.env.BASE ?? '/arcade/freeze-frame-preview/',
  plugins: [react()],
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 4000,
    assetsInlineLimit: 0,
  },
})
