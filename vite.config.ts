import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    define: {
      'process.env.FRONTEND_URL': JSON.stringify(env.FRONTEND_URL),
      'process.env.BACKEND_URL': JSON.stringify(env.BACKEND_URL)
    },
    plugins: [react()],
    // `npm run dev` against a deployed environment: VITE_API_PROXY_TARGET=https://<domain> forwards
    // /api to that reverse proxy, so the UI keeps calling /api as it does behind nginx. `ws` also
    // forwards the WebSocket of the interactive run (/api/snippets/{id}/run).
    server: env.VITE_API_PROXY_TARGET ? {
      proxy: {
        '/api': {target: env.VITE_API_PROXY_TARGET, changeOrigin: true, secure: true, ws: true},
      },
    } : undefined,
  }
})
