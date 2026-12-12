# syntax=docker/dockerfile:1
# The VITE_* values are baked into the JS when it is compiled, so each environment has its own
# image: the CI builds :dev with the dev values and :prod with the prod ones (see ci-cd.yml).
FROM node:20-alpine AS build
WORKDIR /app
# Dependencies first: this layer is reused while package-lock.json doesn't change. Cypress is a
# dependency, but the build doesn't need its binary.
COPY package.json package-lock.json ./
RUN CYPRESS_INSTALL_BINARY=0 npm ci --no-audit --no-fund
COPY . .
# None of these are secrets: they end up in the public JS anyway.
ARG VITE_AUTH0_DOMAIN \
    VITE_AUTH0_CLIENT_ID \
    VITE_AUTH0_AUDIENCE \
    VITE_API_URL=/api
ENV VITE_AUTH0_DOMAIN=$VITE_AUTH0_DOMAIN \
    VITE_AUTH0_CLIENT_ID=$VITE_AUTH0_CLIENT_ID \
    VITE_AUTH0_AUDIENCE=$VITE_AUTH0_AUDIENCE \
    VITE_API_URL=$VITE_API_URL
RUN npm run build

# nginx that runs as a non-root user and listens on 8080.
FROM nginxinc/nginx-unprivileged:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
    CMD wget -q --spider http://127.0.0.1:8080/healthz || exit 1
