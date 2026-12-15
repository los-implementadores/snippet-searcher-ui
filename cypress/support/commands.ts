/// <reference types="cypress" />
import {loginViaAuth0Ui} from "./auth-provider-commands/auth0";
import {LANGUAGE, LANGUAGE_VERSION, rememberSnippet, SnippetResponse} from "./helpers";

Cypress.Commands.add("loginToAuth0", (username?: string, password?: string) => {
  const user = username ?? Cypress.env("AUTH0_USERNAME") as string
  const secret = password ?? Cypress.env("AUTH0_PASSWORD") as string
  if (!user || !secret) {
    throw new Error("Set AUTH0_USERNAME and AUTH0_PASSWORD (or CYPRESS_AUTH0_USERNAME and "
        + "CYPRESS_AUTH0_PASSWORD): a test user of the Auth0 tenant, with username and password")
  }

  const log = Cypress.log({
    displayName: "AUTH0 LOGIN",
    message: [`🔐 Authenticating | ${user}`],
    autoEnd: false,
  })
  log.snapshot("before")

  // After the login the UI lands on the snippet list. Its first request carries the user's access
  // token: the API helpers below reuse it.
  cy.intercept({method: "GET", pathname: "/api/snippets"}).as("listSnippets")
  loginViaAuth0Ui(user, secret)
  cy.wait("@listSnippets").then(({request, response}) => {
    expect(response?.statusCode, "GET /api/snippets").to.eq(200)
    cy.wrap(request.headers["authorization"] as string, {log: false}).as("authorization")
  })

  log.snapshot("after")
  log.end()
})

Cypress.Commands.add("createSnippetViaApi", (name: string, content: string) => {
  return cy.get<string>("@authorization", {log: false}).then(authorization =>
      cy.request({
        method: "POST",
        url: "/api/snippets",
        headers: {Authorization: authorization},
        body: {name, language: LANGUAGE, version: LANGUAGE_VERSION, content},
      }).then(({status, body}) => {
        expect(status, "POST /api/snippets").to.eq(201)
        rememberSnippet(body.id)
        return body as SnippetResponse
      }))
})

Cypress.Commands.add("deleteSnippetViaApi", (id: string) => {
  cy.get<string>("@authorization", {log: false}).then(authorization =>
      cy.request({
        method: "DELETE",
        url: `/api/snippets/${encodeURIComponent(id)}`,
        headers: {Authorization: authorization},
        // 404: the test itself already deleted it.
        failOnStatusCode: false,
      }).its("status", {log: false}).should("be.oneOf", [204, 404]))
})

Cypress.Commands.add("openSnippet", (name: string) => {
  cy.intercept({method: "GET", pathname: "/api/snippets/*"}).as("getSnippet")
  cy.contains("[data-testid=snippet-row]", name).click()
  cy.wait("@getSnippet").its("response.statusCode").should("eq", 200)
  cy.get("[data-testid=snippet-detail-name]").should("have.text", name)
})

Cypress.Commands.add("searchSnippets", (name: string) => {
  cy.intercept({method: "GET", pathname: "/api/snippets", query: {name}}).as("searchSnippets")
  cy.get("[data-testid=snippet-search]").clear().type(name)
  // The list waits for the user to stop typing (800 ms) before asking again.
  cy.wait("@searchSnippets").its("response.statusCode").should("eq", 200)
})

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      /**
       * Logs in through Auth0's login page and lands on the snippet list, keeping the user's access
       * token as `@authorization`. Without arguments it uses AUTH0_USERNAME and AUTH0_PASSWORD.
       * Don't reload the page afterwards (`cy.visit`): see `auth0.ts`.
       */
      loginToAuth0(username?: string, password?: string): Chainable<void>
      /** `POST /api/snippets` with the user's token; the snippet is deleted after the test. */
      createSnippetViaApi(name: string, content: string): Chainable<SnippetResponse>
      /** `DELETE /api/snippets/{id}`; a snippet that no longer exists is fine. */
      deleteSnippetViaApi(id: string): Chainable<void>
      /** Opens the detail of the row with that name. */
      openSnippet(name: string): Chainable<void>
      /** Types in the search box and waits for the filtered list. */
      searchSnippets(name: string): Chainable<void>
    }
  }
}
