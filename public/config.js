// Settings of the environment. The Docker image overwrites this file when it starts
// (docker/40-app-config.sh). Locally it stays empty, and src/config.ts uses the VITE_* variables.
window.__APP_CONFIG__ = {}
