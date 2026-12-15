import {uniqueName} from "../support/helpers";

describe("Home: snippet list", () => {
  beforeEach(() => {
    cy.loginToAuth0()
  })

  it("renders the list with its search, filters and add button", () => {
    cy.get("[data-testid=navbar]").should("contain.text", "Printscript")
    cy.get("[data-testid=snippet-search]").should("be.visible")
    cy.get("[data-testid=snippet-filters]").should("be.visible")
    cy.get("[data-testid=add-snippet-button]").should("be.visible")
    cy.get("[data-testid=snippet-table]").should("be.visible")
  })

  it("lists the user's snippets", () => {
    const name = uniqueName("list")
    cy.createSnippetViaApi(name, 'println("listed");')

    // A name filter, so the new snippet shows up whatever page it would be on.
    cy.searchSnippets(name)
    cy.get("[data-testid=snippet-row]").should("have.length", 1)
        .find("[data-testid=snippet-row-name]").should("have.text", name)
  })

  it("shows the author's name or email, not their Auth0 id", () => {
    const name = uniqueName("author")
    cy.createSnippetViaApi(name, 'println("mine");')

    cy.searchSnippets(name)
    cy.get("[data-testid=snippet-row]").should("have.length", 1)
        .find("[data-testid=snippet-row-author]").invoke("text")
        // An Auth0 id is "<connection>|<id>": auth0|65f…, google-oauth2|1043…
        .should("not.be.empty").and("not.match", /^[\w-]+\|/)
  })

  it("finds snippets by name", () => {
    const prefix = uniqueName("search")
    cy.createSnippetViaApi(`${prefix} alpha`, 'println("alpha");')
    cy.createSnippetViaApi(`${prefix} beta`, 'println("beta");')

    cy.searchSnippets(prefix)
    cy.get("[data-testid=snippet-row]").should("have.length", 2)

    cy.searchSnippets(`${prefix} beta`)
    cy.get("[data-testid=snippet-row]").should("have.length", 1)
        .find("[data-testid=snippet-row-name]").should("have.text", `${prefix} beta`)
  })
})
