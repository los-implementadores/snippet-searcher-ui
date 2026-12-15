// Loaded before every spec: registers the commands and cleans up after each test.
import "./commands"
import {takeCreatedSnippets} from "./helpers"

// Whatever a test created (through the API or the UI) is deleted after it, passed or failed, so the
// test user's list doesn't grow with each run.
afterEach(() => {
  takeCreatedSnippets().forEach(id => cy.deleteSnippetViaApi(id))
})
