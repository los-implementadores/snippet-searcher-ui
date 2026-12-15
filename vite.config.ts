import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    // `npm run dev` against a deployed environment: VITE_API_PROXY_TARGET=https://<domain> forwards
    // /api to that reverse proxy, so the UI keeps calling /api as it does behind nginx. `ws` also
    // forwards the WebSocket of the interactive run (/api/snippets/{id}/run).
    server: env.VITE_API_PROXY_TARGET ? {
      proxy: {
        '/api': {
          target: env.VITE_API_PROXY_TARGET, changeOrigin: true, secure: true, ws: true,
          // The services only accept their own domain as Origin (CORS): without this, every POST,
          // PUT, DELETE and the run's WebSocket from localhost would get 403.
          headers: {Origin: new URL(env.VITE_API_PROXY_TARGET).origin},
        },
      },
    } : undefined,
  }
})
