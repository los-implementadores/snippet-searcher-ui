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

On a push to `dev` or `main`, the `Publish image` job builds the Docker image and pushes it to GHCR:

| Branch | GitHub environment | Tags |
|--------|--------------------|------|
| `dev`  | `dev`              | `ghcr.io/los-implementadores/snippet-searcher-ui:dev`, `:dev-<sha>` |
| `main` | `prod`             | `ghcr.io/los-implementadores/snippet-searcher-ui:prod`, `:prod-<sha>` |

## Environment variables

Vite bakes the `VITE_*` variables into the JS when it compiles. There is no runtime config, so each environment has its own image, compiled with its own values. None of them can be a secret: anyone can read them in the browser.

| Variable | What it is |
|----------|------------|
| `VITE_AUTH0_DOMAIN` | Auth0 tenant domain, without `https://` |
| `VITE_AUTH0_CLIENT_ID` | Client ID of the Auth0 SPA application |
| `VITE_AUTH0_AUDIENCE` | Identifier of the Auth0 API. It must match `AUTH_AUDIENCE` of the services |
| `VITE_API_URL` | Base path of the API (default `/api`) |

- **Local:** copy `.env.example` to `.env.local` and fill it in.
- **CI:** set them as *variables* (not secrets) of the `dev` and `prod` environments, in Settings > Environments. If an Auth0 value is missing, the publish job warns and still builds.

## Docker

```bash
docker build -t snippet-searcher-ui \
  --build-arg VITE_AUTH0_DOMAIN=... \
  --build-arg VITE_AUTH0_CLIENT_ID=... \
  --build-arg VITE_AUTH0_AUDIENCE=... \
  .
docker run --rm -p 8080:8080 snippet-searcher-ui
```

The image is nginx (non-root, port 8080) serving `dist/`:
- Any route that is not a file gets `index.html` (SPA fallback), so a reload on `/rules` works.
- `/assets/*` is cached for a year (the file names have a hash). `index.html` is never cached.
- `/healthz` answers 200, for the Swarm healthcheck.
- `/api/**` is not handled here: the nginx of the stack (`snippet-searcher-infra`) sends it to each service.

## Cypress

To start cypress, make sure that the UI is running and enter: 

```bash
npm run cypress
```

## Enable Auth0

This application uses https://www.npmjs.com/package/@auth0/auth0-react library for Auth0 integration, to enable it you need to change:
* Uncomment autologin in [App.tsx](src/App.tsx)
* Uncomment token retrieval for operations [queries.tsx](src/utils/queries.tsx) 
* Create a `.env` file with the required env vars:
```
VITE_AUTH0_DOMAIN=<domain>
VITE_AUTH0_CLIENT_ID=<client_id>
```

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

- [ ] Integrate Auth0 UI and private routes
- [ ] Integrate your endpoints to the UI (Create custom "SnippetOperations")
- [ ] Dockerize
- [ ] CI/CD
- [ ] Sockets*