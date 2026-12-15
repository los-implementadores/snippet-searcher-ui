/**
 * Login through Auth0's Universal Login, as a user would: the UI redirects every page to Auth0
 * (`withAuthenticationRequired`), the form is filled inside `cy.origin` (another domain), and Auth0
 * redirects back to the UI.
 *
 * The Auth0 SDK keeps the tokens in memory, so every page load asks Auth0 for a new one without
 * showing anything (prompt=none). On localhost Auth0 never allows that without the consent screen.
 * That is why each test logs in again and then moves through the app with its links: after the
 * login, a test must not reload the page (`cy.visit`).
 */

/**
 * The Auth0 tenant's origin. `AUTH0_DOMAIN` if it is set, otherwise the one the UI itself uses: a
 * deployed image writes it to `/config.js` when it starts (`docker/40-app-config.sh`).
 */
export function auth0Origin(): Cypress.Chainable<string> {
  const configured = Cypress.env("AUTH0_DOMAIN") as string | undefined
  if (configured) return cy.wrap(toOrigin(configured), {log: false})
  return cy.request({url: "/config.js", log: false}).then(({body}) => {
    const domain = /auth0Domain:\s*"([^"]+)"/.exec(String(body))?.[1]
    if (!domain) {
      throw new Error("The Auth0 domain is unknown: set AUTH0_DOMAIN (or VITE_AUTH0_DOMAIN), "
          + "the UI under test has no /config.js with it")
    }
    return toOrigin(domain)
  })
}

const toOrigin = (domain: string) => domain.startsWith("http") ? domain.replace(/\/+$/, "") : `https://${domain}`

export function loginViaAuth0Ui(username: string, password: string) {
  auth0Origin().then(origin => {
    // Any page of the UI redirects to Auth0's login.
    cy.visit("/")

    // After the password Auth0 redirects either back to the UI or to its "Authorize App" screen
    // (/u/consent), which it can't skip when the UI runs on localhost. The first of the two pages
    // that loads says which.
    cy.intercept({method: "GET", url: /\/u\/consent\?|[?&]code=/}).as("afterLogin")

    cy.origin(origin, {args: {username, password}}, ({username, password}) => {
      cy.location("pathname").should("eq", "/u/login")
      cy.get("input#username").type(username)
      cy.get("input#password").type(password, {log: false})
      // `action=default` is the Username-Password connection; the Google button has another one.
      cy.get("button[name=action][value=default]").click()
    })

    cy.wait("@afterLogin").then(({request}) => {
      if (request.url.includes("/u/consent")) {
        cy.origin(origin, () => cy.get("button[name=action][value=accept]").click())
      }
    })

    // Back in the UI, logged in.
    cy.location("origin").should("eq", new URL(Cypress.config("baseUrl") ?? "").origin)
    cy.get("[data-testid=navbar]").should("be.visible")
  })
}
