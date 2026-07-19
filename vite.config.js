import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (id.includes('recharts') || id.includes('victory-vendor')) return 'charts'
          if (id.includes('firebase')) return 'firebase'
          if (
            id.includes('react-router')
            || id.includes('react-dom')
            || id.includes('react/')
            || id.includes('scheduler/')
            || id.includes('use-sync-external-store/')
            || id.includes('@remix-run/router')
          ) return 'react'
          return 'vendor'
        },
      },
    },
  },
})
