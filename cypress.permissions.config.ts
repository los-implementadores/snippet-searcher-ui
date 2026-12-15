import {defineConfig} from "cypress";

// Run against Vite with VITE_USE_MOCKS=true. Separate from the Auth0/backend E2E suite.
export default defineConfig({
  e2e: {
    baseUrl: "http://127.0.0.1:5174",
    specPattern: "cypress/permissions/**/*.cy.ts",
    supportFile: false,
    defaultCommandTimeout: 10000,
  },
  video: false,
});
