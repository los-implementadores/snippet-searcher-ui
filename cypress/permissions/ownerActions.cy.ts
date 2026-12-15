describe("Snippet ownership controls", () => {
  const openSnippet = (name: string) => {
    cy.contains("[data-testid=snippet-row]", name).click()
    cy.get("[data-testid=snippet-detail-name]").should("have.text", name)
  }

  beforeEach(() => cy.visit("/"))

  it("explains shared tests, prevents edits and still runs them", () => {
    openSnippet("Shared Snippet")
    cy.get("[data-testid=share-snippet-button]").should("not.exist")
    cy.get("[data-testid=save-snippet-button]").should("not.exist")
    cy.get("[data-testid=delete-snippet-button]").should("not.exist")
    cy.get("[data-testid=test-snippet-button]").click()
    cy.get("[data-testid=tests-read-only]").should("be.visible").and("contain", "read-only")
    cy.get("[data-testid=add-test-button]").should("not.exist")
    cy.get('[role=tabpanel]:visible').within(() => {
      cy.get('input').first().should("have.attr", "readonly")
      cy.contains("button", /^Save$/).should("not.exist")
      cy.contains("button", /^Remove$/).should("not.exist")
      cy.contains("button", /^Test$/).should("be.enabled").click()
      cy.get("[data-testid=test-run-output]").should("contain", "C").and("contain", "D")
    })
  })

  it("keeps owner actions and the newly saved test visible", () => {
    openSnippet("Super Snippet")
    cy.get("[data-testid=share-snippet-button]").should("exist")
    cy.get("[data-testid=save-snippet-button]").should("exist")
    cy.get("[data-testid=delete-snippet-button]").should("exist")
    cy.get("[data-testid=test-snippet-button]").click()
    cy.get("[data-testid=tests-read-only]").should("not.exist")
    cy.get("[data-testid=add-test-button]").click()
    cy.get('[role=tabpanel]:visible').within(() => {
      cy.get('input').first().type("New owner test")
      cy.contains("button", /^Save$/).click()
    })
    cy.contains('[role=tab]', "New owner test").should("be.visible").and("have.attr", "aria-selected", "true")
    cy.get('[role=tabpanel]:visible').within(() => {
      cy.get('input').first().should("have.value", "New owner test")
      cy.contains("button", /^Remove$/).should("be.visible")
    })
  })

  it("explains an empty shared test list without offering creation", () => {
    openSnippet("Super Snippet")
    cy.get("[data-testid=test-snippet-button]").click()
    cy.get('[role=tabpanel]:visible').contains("button", /^Remove$/).click()
    cy.contains('[role=tab]', "Test Case 1").should("not.exist")
    cy.get('[role=tabpanel]:visible').contains("button", /^Remove$/).click()
    cy.contains('[role=tab]', "Test Case 2").should("not.exist")
    cy.get('[role=tabpanel]:visible input').first().type('{esc}')
    cy.get("[data-testid=add-test-button]").should("not.exist")
    cy.get("[data-testid=close-snippet-detail]").click()
    openSnippet("Shared Snippet")
    cy.get("[data-testid=test-snippet-button]").click()
    cy.get("[data-testid=tests-read-only]").should("be.visible")
    cy.contains("This snippet has no tests yet.").should("be.visible")
    cy.get("[data-testid=add-test-button]").should("not.exist")
  })
})
