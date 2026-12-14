import {CreateSnippet, PaginatedSnippets, Snippet, SnippetFile, SnippetListFilters, UpdateSnippet} from './snippet'
import {PaginatedUsers} from "./users.ts";
import {TestCase} from "../types/TestCase.ts";
import {TestRunResult} from "./queries.tsx";
import {FileType} from "../types/FileType.ts";
import {Rule} from "../types/Rule.ts";

export interface SnippetOperations {
  /** `page` starts at 0. Without filters it lists every snippet the user can read, by name. */
  listSnippetDescriptors(page: number, pageSize: number, filters?: SnippetListFilters): Promise<PaginatedSnippets>

  createSnippet(createSnippet: CreateSnippet): Promise<Snippet>

  getSnippetById(id: string): Promise<Snippet | undefined>

  updateSnippetById(id: string, updateSnippet: UpdateSnippet): Promise<Snippet>

  /** `page` starts at 0. */
  getUserFriends(name?: string,page?: number,pageSize?: number): Promise<PaginatedUsers>

  shareSnippet(snippetId: string,userId: string): Promise<Snippet>

  getFormatRules(): Promise<Rule[]>

  getLintingRules(): Promise<Rule[]>

  /** Test cases belong to a snippet. */
  getTestCases(snippetId: string): Promise<TestCase[]>

  /** `version` is the snippet's language version; without it the default one is used. */
  formatSnippet(snippet: string, version?: string): Promise<string>

  /** Creates the test case, or updates it when it has an `id`. */
  postTestCase(snippetId: string, testCase: Partial<TestCase>): Promise<TestCase>

  removeTestCase(snippetId: string, id: string): Promise<string>

  deleteSnippet(id: string): Promise<string>

  /**
   * Runs the test case against the saved content of the snippet. `onOutput` gets each printed line
   * as it arrives, before the promise settles.
   */
  testSnippet(snippetId: string, testCase: Partial<TestCase>, onOutput?: (line: string) => void): Promise<TestRunResult>

  getFileTypes(): Promise<FileType[]>

  modifyFormatRule(newRules: Rule[]): Promise<Rule[]>

  modifyLintingRule(newRules: Rule[]): Promise<Rule[]>

  /**
   * The saved snippet as a file: its original content, or the formatted version that the service
   * stores after each save (`formatted`). Fails while the formatted version is not ready yet.
   */
  downloadSnippet(id: string, formatted: boolean): Promise<SnippetFile>
}
