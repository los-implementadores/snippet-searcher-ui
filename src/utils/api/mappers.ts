import {
  ComplianceEnum,
  ComplianceFilter,
  DEFAULT_SNIPPET_SORT,
  PaginatedSnippets,
  Snippet,
  SnippetListFilters,
  SnippetRelation,
} from "../snippet.ts";
import {FileType} from "../../types/FileType.ts";
import {TestCase} from "../../types/TestCase.ts";
import {Rule} from "../../types/Rule.ts";
import {
  BackendCompliance,
  BackendLanguage,
  BackendPage,
  BackendRule,
  BackendSnippetDetail,
  BackendSnippetRelation,
  BackendSnippetSummary,
  BackendTestCase,
  BackendTestCaseDefinition,
} from "./backendTypes.ts";

/** Pure translations between the services' bodies and the UI's types. */

const COMPLIANCE: Record<BackendCompliance, ComplianceEnum> = {
  PENDING: "pending",
  COMPLIANT: "compliant",
  NOT_COMPLIANT: "not-compliant",
}

export const toCompliance = (compliance: BackendCompliance | string | null | undefined): ComplianceEnum =>
    COMPLIANCE[compliance as BackendCompliance] ?? "failed"

export const extensionOf = (languages: BackendLanguage[], language: string): string =>
    languages.find(l => l.name === language)?.extension ?? ""

/** A listing row has no content: it stays empty until the detail is opened. */
export const toSnippet = (
    snippet: BackendSnippetSummary | BackendSnippetDetail,
    languages: BackendLanguage[],
): Snippet => ({
  id: snippet.id,
  name: snippet.name,
  content: "content" in snippet ? snippet.content ?? "" : "",
  language: snippet.language,
  extension: extensionOf(languages, snippet.language),
  compliance: toCompliance(snippet.compliance),
  author: snippet.ownerId,
  ownerId: snippet.ownerId,
  version: snippet.version,
  description: snippet.description ?? undefined,
  lintViolations: "lintViolations" in snippet
      ? (snippet.lintViolations ?? []).map(v => ({...v, message: v.message ?? undefined}))
      : undefined,
})

/**
 * Each author's name (or email) instead of their Auth0 `sub`, when it is known. Unknown ones keep
 * the `sub`.
 */
export const withAuthorNames = (snippets: Snippet[], names: ReadonlyMap<string, string>): Snippet[] =>
    snippets.map(snippet => ({...snippet, author: names.get(snippet.author) ?? snippet.author}))

export const toPaginatedSnippets = (
    page: BackendPage<BackendSnippetSummary>,
    languages: BackendLanguage[],
): PaginatedSnippets => ({
  page: page.page?.number ?? page.number ?? 0,
  page_size: page.page?.size ?? page.size ?? page.content.length,
  count: page.page?.totalElements ?? page.totalElements ?? page.content.length,
  snippets: page.content.map(s => toSnippet(s, languages)),
})

export const toFileType = (language: BackendLanguage): FileType => ({
  language: language.name,
  extension: language.extension,
})

/** The newest version the language lists, or the configured default. */
export const versionFor = (languages: BackendLanguage[], language: string, fallback: string): string => {
  const versions = languages.find(l => l.name === language)?.versions
  return versions && versions.length ? versions[versions.length - 1] : fallback
}

export const toTestCase = (testCase: BackendTestCase): TestCase => ({
  id: testCase.id,
  name: testCase.name,
  input: testCase.inputs ?? [],
  output: testCase.expectedOutputs ?? [],
})

export const toTestCaseDefinition = (testCase: Partial<TestCase>): BackendTestCaseDefinition => ({
  name: testCase.name ?? "",
  inputs: testCase.input ?? [],
  expectedOutputs: testCase.output ?? [],
})

export const toRule = (rule: BackendRule): Rule => ({
  id: rule.id,
  name: rule.name ?? rule.id,
  isActive: rule.isActive,
  value: rule.value,
})

/** printscript ignores `name`; `value` only travels when the rule has one. */
export const toBackendRule = (rule: Rule): BackendRule => {
  const body: BackendRule = {id: rule.id, isActive: rule.isActive}
  if (rule.value !== undefined && rule.value !== null) body.value = rule.value
  return body
}

const RELATION: Record<SnippetRelation, BackendSnippetRelation> = {
  all: "ALL",
  owned: "OWNED",
  shared: "SHARED",
}

const COMPLIANCE_FILTER: Record<ComplianceFilter, BackendCompliance> = {
  pending: "PENDING",
  compliant: "COMPLIANT",
  "not-compliant": "NOT_COMPLIANT",
}

/**
 * Query of snippets' `GET /snippets`: `relation` (OWNED, SHARED or ALL), `name` (contains, any case),
 * `language` (exact name), `compliance` (PENDING, COMPLIANT, NOT_COMPLIANT) and Spring's
 * `sort=field,direction`. Empty filters are left out, so they don't filter.
 */
export const toListParams = ({name, relation, language, compliance, sort}: SnippetListFilters) => {
  const {field, direction} = sort ?? DEFAULT_SNIPPET_SORT
  const trimmedName = name?.trim()
  return {
    sort: `${field},${direction}`,
    ...(relation && relation !== "all" ? {relation: RELATION[relation]} : {}),
    ...(trimmedName ? {name: trimmedName} : {}),
    ...(language ? {language} : {}),
    ...(compliance ? {compliance: COMPLIANCE_FILTER[compliance]} : {}),
  }
}
