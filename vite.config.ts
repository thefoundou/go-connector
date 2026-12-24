import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  // Same .env the game server reads, so both agree on the port.
  const port = loadEnv(mode, process.cwd(), '').PORT || 8787
  const backend = `http://127.0.0.1:${port}`
  return {
    plugins: [react()],
    server: {
      // The OGS sign-in redirect names this port, so do not drift to another.
      port: 5173,
      strictPort: true,
      proxy: {
        '/config': backend,
        '/ogs-api': backend,
        '/engine': backend,
        '/rooms': { target: backend, ws: true },
      },
    },
  }
})
