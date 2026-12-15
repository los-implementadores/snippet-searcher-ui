import {LANGUAGE, rememberSnippet, uniqueName} from "../support/helpers";

describe("Add snippet", () => {
  beforeEach(() => {
    cy.loginToAuth0()
    cy.intercept({method: "POST", pathname: "/api/snippets"}).as("createSnippet")
  })

  /** Waits for `POST /api/snippets`, checks it created the snippet and registers it for cleanup. */
  const expectCreated = (name: string, content: string) =>
      cy.wait("@createSnippet").then(({response}) => {
        expect(response?.statusCode, "POST /api/snippets").to.eq(201)
        rememberSnippet(response?.body.id)
        expect(response?.body).to.include({name, content, language: LANGUAGE})
        expect(response?.body).to.have.property("id")
      })

  it("creates a snippet written in the editor", () => {
    const name = uniqueName("editor")
    const content = 'const message: string = "hello e2e";\nprintln(message);'

    cy.get("[data-testid=add-snippet-button]").click()
    cy.get("[data-testid=create-snippet-option]").click()
    cy.get("[data-testid=add-snippet-name]").type(name)
    // The editor is a textarea under the highlighted code; {enter} is its new line.
    cy.get("[data-testid=add-snippet-code-editor] textarea")
        .type(content.replace("\n", "{enter}"))
    cy.get("[data-testid=add-snippet-save]").click()

    expectCreated(name, content)
    cy.get("[data-testid=add-snippet-save]").should("not.exist") // the modal closed

    cy.searchSnippets(name)
    cy.contains("[data-testid=snippet-row]", name).should("be.visible")
  })

  it("creates a snippet loaded from a file", () => {
    const name = uniqueName("file")

    cy.readFile("cypress/fixtures/e2e_upload.ps").then((content: string) => {
      cy.get("[data-testid=upload-file-input]").selectFile("cypress/fixtures/e2e_upload.ps", {force: true})

      // The modal opens with the file's name and content.
      cy.get("[data-testid=add-snippet-name]").should("have.value", "e2e_upload")
      cy.get("[data-testid=add-snippet-code-editor] textarea").should("have.value", content)

      cy.get("[data-testid=add-snippet-name]").clear().type(name)
      cy.get("[data-testid=add-snippet-save]").click()

      expectCreated(name, content)
    })
  })
})
