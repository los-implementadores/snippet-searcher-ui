/**
 * Configuration. Where each value comes from, first match wins:
 *
 * 1. `window.__APP_CONFIG__`, from `/config.js`. The Docker image writes it when the container starts
 *    (`docker/40-app-config.sh`), so the same image serves every environment.
 * 2. The Vite env vars, baked in at build time (`.env`, `.env.local`). That is the local case:
 *    `public/config.js` is empty.
 *
 * - `VITE_BACKEND_URL`: base URL of the API. Behind the reverse proxy (infra) it is `/api`, the
 *   default: nginx routes `/api/snippets` and `/api/languages` to snippets, `/api/rules`,
 *   `/api/format` and `/api/tests` to printscript, and `/api/permissions/**` to permissions.
 * - `VITE_AUTH0_DOMAIN`, `VITE_AUTH0_CLIENT_ID`: the Auth0 SPA application.
 * - `VITE_AUTH0_AUDIENCE`: identifier of the Auth0 API (`AUTH_AUDIENCE` of the services). Without
 *   it Auth0 hands out an opaque token that the services reject with 401.
 * - `VITE_DEFAULT_LANGUAGE_VERSION`: version used to create a snippet when `GET /languages` does
 *   not list versions. Defaults to `1.1`.
 * - `VITE_USE_MOCKS`: `true` uses the in-memory fake operations and skips the Auth0 login.
 */
const env = import.meta.env
const runtime = window.__APP_CONFIG__ ?? {}

export const config = {
  backendUrl: (runtime.backendUrl || env.VITE_BACKEND_URL || "/api").replace(/\/+$/, ""),
  auth0: {
    domain: runtime.auth0Domain || env.VITE_AUTH0_DOMAIN || "",
    clientId: runtime.auth0ClientId || env.VITE_AUTH0_CLIENT_ID || "",
    audience: runtime.auth0Audience || env.VITE_AUTH0_AUDIENCE || undefined,
  },
  defaultLanguageVersion: env.VITE_DEFAULT_LANGUAGE_VERSION || "1.1",
  useMocks: env.VITE_USE_MOCKS === "true",
}
