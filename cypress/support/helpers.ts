/**
 * Values and helpers the specs import. No commands are registered here: Cypress bundles the support
 * file and each spec apart, so a module imported by both runs twice, with its own variables. What
 * must be shared between them (the snippets to delete) lives in `Cypress.env`, which is one.
 */

/** The language every test snippet is written in, and its version (snippets' `POST /snippets`). */
export const LANGUAGE = "printscript"
export const LANGUAGE_VERSION = "1.1"

/** A name no other run uses, so parallel or repeated runs against the same environment don't clash. */
export const uniqueName = (prefix: string) => `e2e ${prefix} ${Date.now()}-${Cypress._.random(1000, 9999)}`

const CREATED = "e2eCreatedSnippetIds"

/** Registers a snippet the test created, to delete it after the test (see `e2e.ts`). */
export const rememberSnippet = (id: string) => {
  Cypress.env(CREATED, [...(Cypress.env(CREATED) as string[] | undefined ?? []), id])
}

/** The snippets the test created, forgetting them. */
export const takeCreatedSnippets = (): string[] => {
  const ids = Cypress.env(CREATED) as string[] | undefined ?? []
  Cypress.env(CREATED, [])
  return ids
}

/** snippets' `SnippetResponses.Detail`. */
export type SnippetResponse = {
  id: string
  name: string
  language: string
  version: string
  content: string
  ownerId: string
  compliance: string
}
