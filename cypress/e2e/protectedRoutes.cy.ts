import {auth0Origin} from "../support/auth-provider-commands/auth0";

// Every page requires login (`withAuthenticationRequired`): without a session the UI sends the user
// to Auth0's Universal Login, and after logging in they come back to the UI.
describe("Protected routes", () => {
  ["/", "/rules"].forEach(path => {
    it(`redirects ${path} to the Auth0 login when not logged in`, () => {
      auth0Origin().then(origin => {
        cy.visit(path)
        cy.origin(origin, () => {
          cy.location("pathname").should("eq", "/u/login")
          cy.get("input#username").should("be.visible")
          cy.get("input#password").should("be.visible")
        })
      })
    })
  })

  it("lets a logged-in user into every page", () => {
    cy.loginToAuth0()
    cy.get("[data-testid=snippet-table]").should("be.visible")

    cy.get("[data-testid=nav-rules]").click()
    cy.location("pathname").should("eq", "/rules")
    cy.get("[data-testid=rules-screen]").should("be.visible")

    cy.get("[data-testid=nav-snippets]").click()
    cy.location("pathname").should("eq", "/")
    cy.get("[data-testid=snippet-table]").should("be.visible")
  })
})
