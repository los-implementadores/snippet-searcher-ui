/**
 * Runtime configuration, read from Vite env vars at build time (`.env`, `.env.local` or the CI).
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

export const config = {
  backendUrl: (env.VITE_BACKEND_URL || "/api").replace(/\/+$/, ""),
  auth0: {
    domain: env.VITE_AUTH0_DOMAIN ?? "",
    clientId: env.VITE_AUTH0_CLIENT_ID ?? "",
    audience: env.VITE_AUTH0_AUDIENCE || undefined,
  },
  defaultLanguageVersion: env.VITE_DEFAULT_LANGUAGE_VERSION || "1.1",
  useMocks: env.VITE_USE_MOCKS === "true",
}
