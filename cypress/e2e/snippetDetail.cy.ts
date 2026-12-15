import {SnippetResponse, uniqueName} from "../support/helpers";

describe("Snippet detail", () => {
  const content = 'const greeting: string = "hello e2e";\nprintln(greeting);'
  let snippet: SnippetResponse

  beforeEach(() => {
    cy.loginToAuth0()
    cy.createSnippetViaApi(uniqueName("detail"), content).then(created => {
      snippet = created
      cy.searchSnippets(snippet.name)
      cy.openSnippet(snippet.name)
    })
  })

  it("shows the snippet's code", () => {
    cy.get("[data-testid=snippet-detail-editor] textarea").should("have.value", content)
  })

  it("saves changes to the code", () => {
    cy.intercept({method: "PUT", pathname: `/api/snippets/${snippet.id}`}).as("updateSnippet")
    cy.get("[data-testid=save-snippet-button]").should("be.disabled") // nothing changed yet

    cy.get("[data-testid=snippet-detail-editor] textarea").type("{moveToEnd}{enter}println(2);")
    cy.get("[data-testid=save-snippet-button]").click()

    cy.wait("@updateSnippet").then(({response}) => {
      expect(response?.statusCode, "PUT /api/snippets/{id}").to.eq(200)
      expect(response?.body.content).to.contain("println(2);")
    })
    cy.get("[data-testid=save-snippet-button]").should("be.disabled") // saved
  })

  it("formats the code with the user's rules", () => {
    cy.intercept({method: "POST", pathname: "/api/format"}).as("format")
    cy.get("[data-testid=format-snippet-button]").click()

    cy.wait("@format").then(({response}) => {
      expect(response?.statusCode, "POST /api/format").to.eq(200)
      cy.get("[data-testid=snippet-detail-editor] textarea").should("have.value", response?.body.content)
    })
  })

  it("runs the saved snippet and shows its output", () => {
    cy.get("[data-testid=run-snippet-button]").click()

    cy.get("[data-testid=snippet-output] textarea").invoke("val").should("contain", "hello e2e")
    cy.get("[data-testid=run-status]").should("have.text", "Finished")
  })

  it("deletes the snippet", () => {
    cy.intercept({method: "DELETE", pathname: `/api/snippets/${snippet.id}`}).as("deleteSnippet")
    cy.get("[data-testid=delete-snippet-button]").click()
    cy.get("[data-testid=confirm-delete-button]").click()

    cy.wait("@deleteSnippet").its("response.statusCode").should("eq", 204)
    cy.get("[data-testid=snippet-detail]").should("not.exist")
    cy.contains("[data-testid=snippet-row]", snippet.name).should("not.exist")
  })
})
