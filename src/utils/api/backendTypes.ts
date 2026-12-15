/**
 * Bodies the backend services send and receive, as their code defines them (not the UI's types).
 * The mappers in `mappers.ts` translate between these and the UI's types.
 */

/** snippets: `ComplianceStatus`. */
export type BackendCompliance = "PENDING" | "COMPLIANT" | "NOT_COMPLIANT"

/** snippets: `SnippetRelation`, the `relation` filter of GET /snippets. */
export type BackendSnippetRelation = "OWNED" | "SHARED" | "ALL"

/** snippets: `LintViolation` / printscript: `RuleViolation`. */
export type BackendViolation = {
  rule: string
  message?: string | null
  line: number
  column: number
}

/** snippets: `SnippetResponses.Summary` (GET /snippets). */
export type BackendSnippetSummary = {
  id: string
  name: string
  description?: string | null
  language: string
  version: string
  ownerId: string
  compliance: BackendCompliance
  updatedAt?: string
}

/** snippets: `SnippetResponses.Detail` (GET/POST/PUT /snippets/{id}). */
export type BackendSnippetDetail = BackendSnippetSummary & {
  lintViolations?: BackendViolation[]
  content: string
  createdAt?: string
}

/** snippets: `SnippetRequests.Create` (POST /snippets, JSON). */
export type BackendCreateSnippet = {
  name: string
  description?: string
  language: string
  version: string
  content: string
}

/** snippets: `SnippetRequests.Update` (PUT /snippets/{id}, JSON). Only the fields sent change. */
export type BackendUpdateSnippet = Partial<BackendCreateSnippet>

/**
 * Spring Data `Page` serialized with `PageSerializationMode.VIA_DTO` (snippets enables it).
 * The legacy `DIRECT` shape (`number`, `size`, `totalElements` at the top level) is accepted too.
 */
export type BackendPage<T> = {
  content: T[]
  page?: { size: number; number: number; totalElements: number; totalPages: number }
  size?: number
  number?: number
  totalElements?: number
}

/** snippets: `SupportedLanguage` (GET /languages). `versions` goes away with snippets PR #24. */
export type BackendLanguage = {
  name: string
  extension: string
  versions?: string[]
}

/** snippets: `TestCaseResponse` (GET/POST/PUT /snippets/{id}/tests). */
export type BackendTestCase = {
  id: string
  snippetId: string
  name: string
  inputs: string[]
  expectedOutputs: string[]
}

/** snippets: `TestCaseDefinition` (POST/PUT /snippets/{id}/tests). */
export type BackendTestCaseDefinition = {
  name: string
  inputs: string[]
  expectedOutputs: string[]
}

/** snippets: `finished` event of POST /snippets/{id}/tests/{testId}/run (SSE, US 9). */
export type BackendTestRunResult = {
  result: "success" | "fail"
  outputs: string[]
  error?: string | null
}

/** printscript: GET/PUT /rules/lint and /rules/format. */
export type BackendRule = {
  id: string
  name?: string
  isActive: boolean
  value?: string | number | boolean | null
}

/** printscript: POST /format. */
export type BackendFormatRequest = { content: string; version: string }
export type BackendFormatResponse = { content: string }

/** permissions: GET /users (page starts at 0). */
export type BackendUsersPage = {
  page: number
  page_size: number
  count: number
  users: { id: string; name: string }[]
}

/** permissions: GET /users/lookup?id=…&id=… (1 to 50 ids). The ids that are not users are left out. */
export type BackendUserLookup = {
  users: { id: string; name: string }[]
}

/** permissions: POST /shares. */
export type BackendShareRequest = { snippetId: string; userId: string }
export type BackendShareResponse = { snippetId: string; userId: string; grantedAt: string }
