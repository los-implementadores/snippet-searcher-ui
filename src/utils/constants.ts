export const FRONTEND_URL = process?.env?.FRONTEND_URL ?? "http://localhost:5173"
// Same base the app uses (VITE_BACKEND_URL, `/api` by default), as seen from the dev server.
export const BACKEND_URL = process?.env?.BACKEND_URL ?? `${FRONTEND_URL}/api`
export const AUTH0_USERNAME = process?.env?.AUTH0_USERNAME ?? ""
export const AUTH0_PASSWORD = process?.env?.AUTH0_PASSWORD ?? ""
