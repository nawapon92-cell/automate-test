import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const api = `http://localhost:${process.env.PORT ?? 8787}`

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Lovable previews expect the dev server on port 8080.
    host: true,
    port: 8080,
    proxy: { '/api': api, '/files': api, '/download': api },
  },
})
