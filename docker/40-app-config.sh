#!/bin/sh
# Writes the environment's settings to /config.js before nginx starts: the nginx image runs every
# executable *.sh in /docker-entrypoint.d/. So one image serves dev and prod, and the stack
# (snippet-searcher-infra) passes the values as variables. None is a secret: they reach the browser.
set -eu

: "${AUTH0_DOMAIN:?set AUTH0_DOMAIN: the Auth0 tenant, without https://}"
: "${AUTH0_CLIENT_ID:?set AUTH0_CLIENT_ID: the environment's Auth0 SPA application}"
: "${AUTH0_AUDIENCE:?set AUTH0_AUDIENCE: identifier of the Auth0 API, AUTH_AUDIENCE of the services}"
BACKEND_URL=${BACKEND_URL:-/api}

for value in "$AUTH0_DOMAIN" "$AUTH0_CLIENT_ID" "$AUTH0_AUDIENCE" "$BACKEND_URL"; do
  if printf '%s' "$value" | grep -q '[^[:print:]]'; then
    echo "40-app-config.sh: a setting has a non-printable character" >&2
    exit 1
  fi
done

# A JSON string literal, which is also a JavaScript one.
json() {
  printf '"%s"' "$(printf '%s' "$1" | sed 's/[\\"]/\\&/g')"
}

cat > /usr/share/nginx/html/config.js <<CONFIG
// Written by 40-app-config.sh when the container started.
window.__APP_CONFIG__ = {
  auth0Domain: $(json "$AUTH0_DOMAIN"),
  auth0ClientId: $(json "$AUTH0_CLIENT_ID"),
  auth0Audience: $(json "$AUTH0_AUDIENCE"),
  backendUrl: $(json "$BACKEND_URL"),
}
CONFIG
echo "40-app-config.sh: /config.js for $AUTH0_DOMAIN, audience $AUTH0_AUDIENCE"
