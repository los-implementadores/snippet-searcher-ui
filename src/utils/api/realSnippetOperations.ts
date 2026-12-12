import axios, {AxiosInstance} from "axios";
import autoBind from "auto-bind";
import {SnippetOperations} from "../snippetOperations.ts";
import {CreateSnippet, PaginatedSnippets, Snippet, UpdateSnippet} from "../snippet.ts";
import {PaginatedUsers} from "../users.ts";
import {TestCase} from "../../types/TestCase.ts";
import {TestCaseResult} from "../queries.tsx";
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
  BackendTestRunRequest,
  BackendTestRunResponse,
  BackendUpdateSnippet,
  BackendUsersPage,
} from "./backendTypes.ts";
import {
  toBackendRule,
  toFileType,
  toPaginatedSnippets,
  toRule,
  toSnippet,
  toTestCase,
  toTestCaseDefinition,
  versionFor,
} from "./mappers.ts";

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
 * | `/rules`, `/format`, `/tests` | printscript |
 * | `/permissions` (`/users`, `/shares`) | permissions |
 *
 * Every request carries `Authorization: Bearer <Auth0 access token>`. Failures are thrown as
 * {@link ApiError}, with the problem's `detail` (and the violations, if any) as message.
 */
export class RealSnippetOperations implements SnippetOperations {
  private readonly http: AxiosInstance
  private readonly defaultLanguageVersion: string
  private languages?: Promise<BackendLanguage[]>

  constructor({baseUrl, getToken, defaultLanguageVersion}: RealSnippetOperationsOptions) {
    this.defaultLanguageVersion = defaultLanguageVersion
    this.http = axios.create({baseURL: baseUrl, headers: {Accept: "application/json"}})
    this.http.interceptors.request.use(async request => {
      request.headers.set("Authorization", `Bearer ${await getToken()}`)
      return request
    })
    this.http.interceptors.response.use(response => response, error => Promise.reject(toApiError(error)))
    autoBind(this)
  }

  // --- snippets ----------------------------------------------------------------------------------

  async listSnippetDescriptors(page: number, pageSize: number, snippetName?: string): Promise<PaginatedSnippets> {
    const [response, languages] = await Promise.all([
      this.http.get<BackendPage<BackendSnippetSummary>>("/snippets", {
        params: {page, size: pageSize, sort: "name,asc", ...(snippetName ? {name: snippetName} : {})},
      }),
      this.getLanguages(),
    ])
    return toPaginatedSnippets(response.data, languages)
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
    return snippet && toSnippet(snippet, await this.getLanguages())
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
   * printscript's `POST /tests/run` needs the code and its version, so the snippet is read first:
   * the test runs against what is saved, not against unsaved changes in the editor.
   */
  async testSnippet(snippetId: string, testCase: Partial<TestCase>): Promise<TestCaseResult> {
    const snippet = await this.fetchSnippet(snippetId)
    if (!snippet) throw new ApiError("The snippet no longer exists", 404)
    const body: BackendTestRunRequest = {
      content: snippet.content,
      version: snippet.version,
      inputs: testCase.input ?? [],
      expectedOutputs: testCase.output ?? [],
    }
    const {data} = await this.http.post<BackendTestRunResponse>("/tests/run", body)
    return data.result === "success" ? "success" : "fail"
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
