import axios, {AxiosInstance} from "axios";
import autoBind from "auto-bind";
import {SnippetOperations} from "../snippetOperations.ts";
import {CreateSnippet, PaginatedSnippets, Snippet, SnippetFile, SnippetListFilters, UpdateSnippet} from "../snippet.ts";
import {PaginatedUsers} from "../users.ts";
import {TestCase} from "../../types/TestCase.ts";
import {TestRunResult} from "../queries.tsx";
import {FileType} from "../../types/FileType.ts";
import {Rule} from "../../types/Rule.ts";
import {ApiError, toApiError} from "./apiError.ts";
import {
  BackendCreateSnippet,
  BackendFormatRequest,
  BackendFormatResponse,
  BackendLanguage,
  BackendPage,
  BackendRule,
  BackendShareRequest,
  BackendShareResponse,
  BackendSnippetDetail,
  BackendSnippetSummary,
  BackendTestCase,
  BackendTestRunResult,
  BackendUpdateSnippet,
  BackendUserLookup,
  BackendUsersPage,
} from "./backendTypes.ts";
import {
  toBackendRule,
  toFileType,
  toListParams,
  toPaginatedSnippets,
  toRule,
  toSnippet,
  toTestCase,
  toTestCaseDefinition,
  versionFor,
  withAuthorNames,
} from "./mappers.ts";

/** The most ids `GET /permissions/users/lookup` takes. */
const AUTHOR_LOOKUP_LIMIT = 50

export type TokenProvider = () => Promise<string>

export type RealSnippetOperationsOptions = {
  /** Base URL of the API, `/api` behind the reverse proxy. */
  baseUrl: string
  /** Returns the Auth0 access token (`getAccessTokenSilently`). */
  getToken: TokenProvider
  /** Version used when `GET /languages` does not list versions. */
  defaultLanguageVersion: string
}

/**
 * Adapter between the UI and the services, through the reverse proxy (infra `stack/nginx`):
 *
 * | Prefix | Service |
 * |---|---|
 * | `/snippets`, `/languages` | snippets |
 * | `/rules`, `/format` | printscript |
 * | `/permissions` (`/users`, `/shares`) | permissions |
 *
 * Every request carries `Authorization: Bearer <Auth0 access token>`. Failures are thrown as
 * {@link ApiError}, with the problem's `detail` (and the violations, if any) as message.
 */
export class RealSnippetOperations implements SnippetOperations {
  private readonly http: AxiosInstance
  private readonly baseUrl: string
  private readonly getToken: TokenProvider
  private readonly defaultLanguageVersion: string
  private languages?: Promise<BackendLanguage[]>
  /** Authors' names already looked up, by `sub`: the list doesn't ask again for the same author. */
  private readonly authorNames = new Map<string, string>()

  constructor({baseUrl, getToken, defaultLanguageVersion}: RealSnippetOperationsOptions) {
    this.defaultLanguageVersion = defaultLanguageVersion
    this.baseUrl = baseUrl
    this.getToken = getToken
    this.http = axios.create({baseURL: baseUrl, headers: {Accept: "application/json"}})
    this.http.interceptors.request.use(async request => {
      request.headers.set("Authorization", `Bearer ${await getToken()}`)
      return request
    })
    this.http.interceptors.response.use(response => response, error => Promise.reject(toApiError(error)))
    autoBind(this)
  }

  // --- snippets ----------------------------------------------------------------------------------

  /** `GET /snippets?relation&name&language&compliance&sort`: see {@link toListParams}. */
  async listSnippetDescriptors(page: number, pageSize: number, filters: SnippetListFilters = {}): Promise<PaginatedSnippets> {
    const [response, languages] = await Promise.all([
      this.http.get<BackendPage<BackendSnippetSummary>>("/snippets", {
        params: {page, size: pageSize, ...toListParams(filters)},
      }),
      this.getLanguages(),
    ])
    const snippets = toPaginatedSnippets(response.data, languages)
    return {...snippets, snippets: await this.withAuthorNames(snippets.snippets)}
  }

  async createSnippet(createSnippet: CreateSnippet): Promise<Snippet> {
    const languages = await this.getLanguages()
    const body: BackendCreateSnippet = {
      name: createSnippet.name,
      language: createSnippet.language,
      version: versionFor(languages, createSnippet.language, this.defaultLanguageVersion),
      content: createSnippet.content,
    }
    const {data} = await this.http.post<BackendSnippetDetail>("/snippets", body)
    return toSnippet(data, languages)
  }

  async getSnippetById(id: string): Promise<Snippet | undefined> {
    const snippet = await this.fetchSnippet(id)
    if (!snippet) return undefined
    const [named] = await this.withAuthorNames([toSnippet(snippet, await this.getLanguages())])
    return named
  }

  async updateSnippetById(id: string, updateSnippet: UpdateSnippet): Promise<Snippet> {
    const body: BackendUpdateSnippet = {content: updateSnippet.content}
    const [{data}, languages] = await Promise.all([
      this.http.put<BackendSnippetDetail>(`/snippets/${encodeURIComponent(id)}`, body),
      this.getLanguages(),
    ])
    return toSnippet(data, languages)
  }

  async deleteSnippet(id: string): Promise<string> {
    await this.http.delete(`/snippets/${encodeURIComponent(id)}`)
    return id
  }

  /**
   * `GET /snippets/{id}/download[?formatted=true]` answers the file as `text/plain`, named by
   * `Content-Disposition`. It is read as text so a snippet that looks like JSON stays as it is; an
   * error is still a problem (409 while the formatted version is not ready), parsed for its detail.
   */
  async downloadSnippet(id: string, formatted: boolean): Promise<SnippetFile> {
    const response = await this.http.get<string>(`/snippets/${encodeURIComponent(id)}/download`, {
      params: formatted ? {formatted: true} : {},
      headers: {Accept: "text/plain, application/problem+json"},
      responseType: "text",
      transformResponse: (data, headers) =>
          typeof data === "string" && String(headers["content-type"] ?? "").includes("json") ? parseJson(data) : data,
    })
    const fileName = fileNameFrom(response.headers["content-disposition"])
    if (fileName) return {fileName, content: response.data}
    // The header is missing when a proxy or CORS hides it: name it after the snippet, as snippets does.
    const snippet = await this.getSnippetById(id)
    return {fileName: snippet ? `${snippet.name}.${snippet.extension}` : `snippet-${id}`, content: response.data}
  }

  async getFileTypes(): Promise<FileType[]> {
    return (await this.getLanguages()).map(toFileType)
  }

  // --- test cases (stored in snippets, run in printscript) ---------------------------------------

  async getTestCases(snippetId: string): Promise<TestCase[]> {
    const {data} = await this.http.get<BackendTestCase[]>(this.testsPath(snippetId))
    return data.map(toTestCase)
  }

  async postTestCase(snippetId: string, testCase: Partial<TestCase>): Promise<TestCase> {
    const body = toTestCaseDefinition(testCase)
    const {data} = testCase.id
        ? await this.http.put<BackendTestCase>(`${this.testsPath(snippetId)}/${encodeURIComponent(testCase.id)}`, body)
        : await this.http.post<BackendTestCase>(this.testsPath(snippetId), body)
    return toTestCase(data)
  }

  async removeTestCase(snippetId: string, id: string): Promise<string> {
    await this.http.delete(`${this.testsPath(snippetId)}/${encodeURIComponent(id)}`)
    return id
  }

  /**
   * snippets runs the saved test against the saved snippet (`POST /snippets/{id}/tests/{testId}/run`,
   * US 9) and answers Server-Sent Events: `output` per printed line, then `finished` with the result,
   * or `error`. The browser's EventSource can't POST nor send `Authorization`, so it is read with
   * fetch. A test must be saved before it can run: the endpoint takes its id. Each `output` line
   * goes to `onOutput` as soon as it is read.
   */
  async testSnippet(snippetId: string, testCase: Partial<TestCase>, onOutput?: (line: string) => void): Promise<TestRunResult> {
    if (!testCase.id) throw new ApiError("Save the test before running it")
    const url = `${this.baseUrl}${this.testsPath(snippetId)}/${encodeURIComponent(testCase.id)}/run`
    let response: Response
    try {
      response = await fetch(url, {
        method: "POST",
        headers: {Accept: "text/event-stream", Authorization: `Bearer ${await this.getToken()}`},
      })
    } catch (error) {
      throw new ApiError(`Network error: ${error instanceof Error ? error.message : String(error)}`)
    }
    if (!response.ok) throw await problemError(response)
    const result = await readTestRun(response, onOutput)
    return {
      result: result.result === "success" ? "success" : "fail",
      outputs: result.outputs ?? [],
      ...(result.error ? {error: result.error} : {}),
    }
  }

  // --- printscript: format and rules ---------------------------------------------------------------

  async formatSnippet(snippet: string, version?: string): Promise<string> {
    const body: BackendFormatRequest = {content: snippet, version: version ?? this.defaultLanguageVersion}
    const {data} = await this.http.post<BackendFormatResponse>("/format", body)
    return data.content
  }

  getFormatRules(): Promise<Rule[]> {
    return this.getRules("format")
  }

  getLintingRules(): Promise<Rule[]> {
    return this.getRules("lint")
  }

  modifyFormatRule(newRules: Rule[]): Promise<Rule[]> {
    return this.putRules("format", newRules)
  }

  modifyLintingRule(newRules: Rule[]): Promise<Rule[]> {
    return this.putRules("lint", newRules)
  }

  // --- permissions -------------------------------------------------------------------------------

  async getUserFriends(name: string = "", page: number = 0, pageSize: number = 10): Promise<PaginatedUsers> {
    const {data} = await this.http.get<BackendUsersPage>("/permissions/users", {
      params: {name, page, page_size: pageSize},
    })
    return data
  }

  /** permissions doesn't know the snippet's data: after the grant, it is read again from snippets. */
  async shareSnippet(snippetId: string, userId: string): Promise<Snippet> {
    const body: BackendShareRequest = {snippetId, userId}
    await this.http.post<BackendShareResponse>("/permissions/shares", body)
    const snippet = await this.getSnippetById(snippetId)
    if (!snippet) throw new ApiError("The snippet no longer exists", 404)
    return snippet
  }

  // --- helpers -----------------------------------------------------------------------------------

  /**
   * `GET /permissions/users/lookup?id=…&id=…`: each author's name instead of their Auth0 `sub`, asking
   * only for the authors not looked up yet (up to 50 per request). If permissions fails, the snippets
   * still load, with the `sub` of those authors.
   */
  private async withAuthorNames(snippets: Snippet[]): Promise<Snippet[]> {
    const unknown = [...new Set(snippets.map(snippet => snippet.author))]
        .filter(id => id && !this.authorNames.has(id))
    for (let start = 0; start < unknown.length; start += AUTHOR_LOOKUP_LIMIT) {
      const ids = unknown.slice(start, start + AUTHOR_LOOKUP_LIMIT)
      try {
        const {data} = await this.http.get<BackendUserLookup>("/permissions/users/lookup", {
          params: new URLSearchParams(ids.map(id => ["id", id])),
        })
        data.users.forEach(user => this.authorNames.set(user.id, user.name))
      } catch (error) {
        console.warn("Could not look up the snippets' authors", error)
      }
    }
    return withAuthorNames(snippets, this.authorNames)
  }

  /** `undefined` when the snippet doesn't exist or the caller can't read it (both are 404). */
  private async fetchSnippet(id: string): Promise<BackendSnippetDetail | undefined> {
    try {
      const {data} = await this.http.get<BackendSnippetDetail>(`/snippets/${encodeURIComponent(id)}`)
      return data
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return undefined
      throw error
    }
  }

  /** `GET /languages` rarely changes: it is asked once per adapter, and again after a failure. */
  private getLanguages(): Promise<BackendLanguage[]> {
    if (!this.languages) {
      this.languages = this.http.get<BackendLanguage[]>("/languages")
          .then(response => response.data)
          .catch(error => {
            this.languages = undefined
            throw error
          })
    }
    return this.languages
  }

  private async getRules(kind: "lint" | "format"): Promise<Rule[]> {
    const {data} = await this.http.get<BackendRule[]>(`/rules/${kind}`)
    return data.map(toRule)
  }

  private async putRules(kind: "lint" | "format", rules: Rule[]): Promise<Rule[]> {
    const {data} = await this.http.put<BackendRule[]>(`/rules/${kind}`, rules.map(toBackendRule))
    return data.map(toRule)
  }

  private testsPath(snippetId: string) {
    return `/snippets/${encodeURIComponent(snippetId)}/tests`
  }
}

const parseJson = (data: string): unknown => {
  try {
    return JSON.parse(data)
  } catch {
    return data
  }
}

/** The file name of `Content-Disposition: attachment; filename="a.ps"` (or `filename*=UTF-8''a.ps`). */
export const fileNameFrom = (header: unknown): string | undefined => {
  if (typeof header !== "string") return undefined
  const encoded = /filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/.exec(header)
  if (encoded) {
    try {
      return decodeURIComponent(encoded[1].trim().replace(/^"|"$/g, ""))
    } catch {
      // fall back to the plain filename
    }
  }
  const plain = /filename\s*=\s*("([^"]*)"|[^;]+)/.exec(header)
  const name = plain && (plain[2] ?? plain[1]).trim()
  return name || undefined
}

/** An RFC 7807 error answered before the stream opens (404 no access, 409 another run going...). */
const problemError = async (response: Response): Promise<ApiError> => {
  let detail: string | undefined
  try {
    const body = await response.json() as { detail?: string; title?: string }
    detail = body.detail || body.title
  } catch {
    detail = undefined
  }
  return new ApiError(detail || `Request failed (${response.status})`, response.status)
}

/** Reads the SSE stream of a test run until `finished` (or `error`), passing on each `output` line. */
export const readTestRun = async (
    response: Response,
    onOutput?: (line: string) => void,
): Promise<BackendTestRunResult> => {
  if (!response.body) throw new ApiError("The test run sent no response")
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ""
  for (;;) {
    const {value, done} = await reader.read()
    buffer = (buffer + (value ?? "")).replace(/\r\n?/g, "\n")
    let end: number
    while ((end = buffer.indexOf("\n\n")) >= 0) {
      const event = parseSseEvent(buffer.slice(0, end))
      buffer = buffer.slice(end + 2)
      if (event.name === "output") {
        const line = parseOutputLine(event.data)
        if (line !== undefined) onOutput?.(line)
        continue
      }
      if (event.name === "finished") {
        await reader.cancel()
        return JSON.parse(event.data) as BackendTestRunResult
      }
      if (event.name === "error") {
        await reader.cancel()
        const body = JSON.parse(event.data) as { detail?: string }
        throw new ApiError(body.detail || "The test could not be run", 502)
      }
    }
    if (done) throw new ApiError("The test run ended without a result")
  }
}

/** `{"line": "..."}`; a malformed event is skipped rather than failing the whole run. */
const parseOutputLine = (data: string): string | undefined => {
  try {
    const {line} = JSON.parse(data) as { line?: unknown }
    return typeof line === "string" ? line : undefined
  } catch {
    return undefined
  }
}

const parseSseEvent = (block: string) => {
  let name = "message"
  const data: string[] = []
  for (const line of block.split("\n")) {
    if (line.startsWith("event:")) name = line.slice(6).trim()
    else if (line.startsWith("data:")) data.push(line.slice(5).replace(/^ /, ""))
  }
  return {name, data: data.join("\n")}
}
