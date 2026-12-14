# syntax=docker/dockerfile:1
# One image for every environment: it compiles without the environment's settings, and writes them
# to /config.js when the container starts (docker/40-app-config.sh), from AUTH0_DOMAIN,
# AUTH0_CLIENT_ID, AUTH0_AUDIENCE and, optionally, BACKEND_URL.
FROM node:20-alpine AS build
WORKDIR /app
# Dependencies first: this layer is reused while package-lock.json doesn't change. Cypress is a
# dependency, but the build doesn't need its binary.
COPY package.json package-lock.json ./
RUN CYPRESS_INSTALL_BINARY=0 npm ci --no-audit --no-fund
COPY . .
RUN npm run build

# The stack reverse proxy reaches this container on port 80.
FROM nginx:1.30-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
COPY --chmod=755 docker/40-app-config.sh /docker-entrypoint.d/40-app-config.sh
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
    CMD wget -q --spider http://127.0.0.1:80/healthz || exit 1
