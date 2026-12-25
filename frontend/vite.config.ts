import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Fixed port, so it never clashes with the senior school's site on 5300.
  server: {
    port: 5400,
    strictPort: true,
    proxy: { '/api': 'http://localhost:5100' }, // the backend (see backend/README.md)
  },
})
