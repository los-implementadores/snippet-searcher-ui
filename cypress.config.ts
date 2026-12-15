import {defineConfig} from "cypress";
import dotenv from "dotenv";

// Local runs can keep their values in a git-ignored `.env` (or export them). Every variable can also
// be given with the CYPRESS_ prefix (CYPRESS_AUTH0_USERNAME, ...), which is what the CI does.
dotenv.config();

export default defineConfig({
  e2e: {
    // The UI under test: `npm run dev` by default, or a deployed environment
    // (FRONTEND_URL=https://los-implementadores-dev.duckdns.org).
    baseUrl: process.env.FRONTEND_URL || "http://localhost:5173",
    env: {
      // Only what the tests need reaches the browser, never the whole process.env.
      // The Auth0 tenant is read from the UI's /config.js when it is not given (deployed images write it).
      AUTH0_DOMAIN: process.env.AUTH0_DOMAIN || process.env.VITE_AUTH0_DOMAIN || "",
      // A test user of the Username-Password connection. It must exist in the tenant and have no MFA.
      AUTH0_USERNAME: process.env.AUTH0_USERNAME || "",
      AUTH0_PASSWORD: process.env.AUTH0_PASSWORD || "",
    },
    // The deployed environments answer through the internet: give them some slack.
    defaultCommandTimeout: 15000,
    requestTimeout: 15000,
    responseTimeout: 30000,
    retries: {runMode: 1, openMode: 0},
    video: false,
  },
});
