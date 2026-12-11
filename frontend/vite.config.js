import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// In development, requests to /api and /health are forwarded to the FastAPI backend,
// so you don't need to set VITE_API_URL locally.
export default defineConfig({
  plugins: [react()],
  // pdfmake (PDF export) is big but only loaded when "Download PDF" is clicked
  build: { chunkSizeWarningLimit: 1500 },
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:8000', changeOrigin: true },
      '/health': { target: 'http://localhost:8000', changeOrigin: true },
    },
  },
})
