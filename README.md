# Printscript UI

This is a React project using Vite and Node.js 20. This README will guide you on how to set up and start the project locally.

## Prerequisites

Before you begin, ensure you have met the following requirements:

- You have installed Node.js 20 or later
- You have installed npm

## Getting Started

To get a local copy up and running, follow these steps:

### 1. Fork this Repository in your github account

### 2. Clone the Repository

```bash
git clone https://github.com/your-username/printscript-ui.git
```

###  3. Navigate to the Project Directory
```bash
cd printscript-ui
```

### 4. Install Dependencies
```bash
npm install
```

### 5. Start the Development Server

```bash
npm run dev
```

This will start the Vite development server. You can now open your browser and navigate to http://localhost:5173/ to see the application running.

## Build production version

To use this UI in production you should use an optimized and static version, this command will generate this version in `dist` directory:  

```bash
npm run build
```

## Lint

```bash
npm run lint
```

It fails on any error or warning (`--max-warnings 0`).

## CI

`.github/workflows/ci-cd.yml` runs on every PR and push to `dev` and `main`. The `Lint & Build` job runs `npm ci`, `npm run lint` and `npm run build`. The ruleset of `main` and `dev` requires this check by name, so a PR that fails lint or build can't be merged. Run `npm run lint && npm run build` before pushing.

Build once, deploy many: only `dev` compiles.

| Branch | Job | Tags |
|--------|-----|------|
| `dev`  | `Publish image` builds the image | `ghcr.io/los-implementadores/snippet-searcher-ui:dev`, `:dev-<sha>` |
| `main` | `Promote to prod` builds nothing | `ghcr.io/los-implementadores/snippet-searcher-ui:prod`, `:prod-<sha>` |

`Promote to prod` looks for the dev commit with exactly the same code as `main` (merge, squash or rebase: the same tree), waits for its `:dev-<sha>` if that run is still publishing, and copies it as `:prod` with `docker buildx imagetools create`, the same digest. So prod runs the image that ran in dev. A fix pushed straight to `main`, which has no dev commit, fails the promotion: it lands in `dev` first.

## Environment variables

The same image runs in every environment. When the container starts, `docker/40-app-config.sh` writes the environment's settings to `/config.js`, which `index.html` loads before the app; `src/config.ts` reads them from there. None of them can be a secret: anyone can read them in the browser.

| Container variable | Local (Vite) | What it is |
|--------------------|--------------|------------|
| `AUTH0_DOMAIN` | `VITE_AUTH0_DOMAIN` | Auth0 tenant domain, without `https://` |
| `AUTH0_CLIENT_ID` | `VITE_AUTH0_CLIENT_ID` | Client ID of the environment's Auth0 SPA application |
| `AUTH0_AUDIENCE` | `VITE_AUTH0_AUDIENCE` | Identifier of the Auth0 API. It must match `AUTH_AUDIENCE` of the services |
| `BACKEND_URL` | `VITE_BACKEND_URL` | Base path of the API (default `/api`) |

- **Local:** copy `.env.example` to `.env.local` and fill it in. `public/config.js` is empty, so the `VITE_*` values are used.
- **Environments:** the stack (`snippet-searcher-infra`) passes the container variables. The container doesn't start if an Auth0 one is missing, so a deploy that cannot log in rolls back.

## Docker

```bash
docker build -t snippet-searcher-ui .
docker run --rm -p 8080:80 \
  -e AUTH0_DOMAIN=... -e AUTH0_CLIENT_ID=... -e AUTH0_AUDIENCE=... \
  snippet-searcher-ui
```

The image is nginx (port 80) serving `dist/`:
- Any route that is not a file gets `index.html` (SPA fallback), so a reload on `/rules` works.
- `/assets/*` is cached for a year (the file names have a hash). `index.html` and `/config.js` are revalidated on every load.
- `/healthz` answers 200, for the Swarm healthcheck.
- `/api/**` is not handled here: the nginx of the stack (`snippet-searcher-infra`) sends it to each service.

## Cypress

To start cypress, make sure that the UI is running and enter: 

```bash
npm run cypress
```

## Backend and Auth0

The UI talks to the services through the reverse proxy of
[snippet-searcher-infra](https://github.com/los-implementadores/snippet-searcher-infra), under `/api`.
The adapter is `src/utils/api/realSnippetOperations.ts` (it implements `SnippetOperations`):

| UI operation | Request | Service |
|---|---|---|
| list, create, get, update, delete snippets | `GET/POST /api/snippets`, `GET/PUT/DELETE /api/snippets/{id}` | snippets |
| file types | `GET /api/languages` | snippets |
| test cases | `GET/POST /api/snippets/{id}/tests`, `PUT/DELETE /api/snippets/{id}/tests/{testId}` | snippets |
| run a saved test (US 9) | `POST /api/snippets/{id}/tests/{testId}/run`, Server-Sent Events | snippets, which runs it in printscript |
| format | `POST /api/format` | printscript |
| lint and format rules | `GET/PUT /api/rules/lint`, `GET/PUT /api/rules/format` | printscript |
| search users | `GET /api/permissions/users?name=&page=&page_size=` (page starts at 0) | permissions |
| share | `POST /api/permissions/shares`, then `GET /api/snippets/{id}` | permissions, snippets |
| run a snippet, typing its inputs (US 10) | WebSocket `/api/snippets/{id}/run` (`src/utils/api/interactiveRun.ts`) | snippets, which runs it in printscript |

The interactive run (Run button in the snippet's detail) runs the **saved** version. A browser cannot
send `Authorization` when opening a WebSocket, so the token goes in the first message
(`{"type": "auth", "token": ...}`); then the snippet's output arrives line by line and the input box
turns on when it asks for an input. Closing the detail or pressing Stop closes the socket, which
stops the run. The protocol is in the snippets service's README.

Every request carries the Auth0 access token (`Authorization: Bearer ...`). Every page requires
login. Create a `.env.local` from [`.env.example`](.env.example):

```
VITE_AUTH0_DOMAIN=<domain>
VITE_AUTH0_CLIENT_ID=<client_id>
VITE_AUTH0_AUDIENCE=<identifier of the Auth0 API, the services' AUTH_AUDIENCE>
```

Without `VITE_AUTH0_AUDIENCE` Auth0 hands out an opaque token and every service answers 401.

To run `npm run dev` against a deployed environment, set
`VITE_API_PROXY_TARGET=https://<domain>`: the dev server forwards `/api` there, WebSockets included. To work without
backend or login, set `VITE_USE_MOCKS=true` (in-memory fake operations).

If you get 401 loop when getting token:
* Change application type in Auth0 to "Regular Web Application"
* In Application Settings > Credentials > "Authentication Method" select "None" 

## Start working

1. Fork the Project
2. Do your magic

## Contributing

1. Create your Feature Branch in this repo (git checkout -b feature/AmazingFeature)
2. Commit your Changes (git commit -m 'Add some AmazingFeature')
3. Push to the Branch (git push origin feature/AmazingFeature)
4. Open a Pull Request

## Tasks

- [x] Integrate Auth0 UI and private routes
- [x] Integrate your endpoints to the UI (Create custom "SnippetOperations")
- [x] Dockerize
- [x] CI and image publication (deployment is managed by infra)
- [ ] Sockets*