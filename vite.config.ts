import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    target: 'chrome100', cssTarget: 'chrome100', sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react-runtime'
          if (/\/node_modules\/(dexie|dexie-react-hooks|zod)\//.test(id)) return 'local-data'
        },
      },
    },
  },
  server: { host: '127.0.0.1' },
})

