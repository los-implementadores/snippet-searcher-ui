/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_BACKEND_URL?: string
  readonly VITE_AUTH0_DOMAIN?: string
  readonly VITE_AUTH0_CLIENT_ID?: string
  readonly VITE_AUTH0_AUDIENCE?: string
  readonly VITE_DEFAULT_LANGUAGE_VERSION?: string
  readonly VITE_USE_MOCKS?: string
  readonly VITE_API_PROXY_TARGET?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

/** What `/config.js` sets: the environment's values, written when the container starts. */
interface AppConfig {
  readonly auth0Domain?: string
  readonly auth0ClientId?: string
  readonly auth0Audience?: string
  readonly backendUrl?: string
}

interface Window {
  readonly __APP_CONFIG__?: AppConfig
}
