import {SnippetOperations} from '../snippetOperations'
import {FAKE_USER_ID, FakeSnippetStore} from './fakeSnippetStore'
import {CreateSnippet, DEFAULT_SNIPPET_SORT, PaginatedSnippets, Snippet, SnippetFile, SnippetListFilters, UpdateSnippet} from '../snippet'
import autoBind from 'auto-bind'
import {PaginatedUsers} from "../users.ts";
import {TestCase} from "../../types/TestCase.ts";
import {TestRunResult} from "../queries.tsx";
import {FileType} from "../../types/FileType.ts";
import {Rule} from "../../types/Rule.ts";

const DELAY: number = 1000

export class FakeSnippetOperations implements SnippetOperations {
  private readonly fakeStore = new FakeSnippetStore()

  constructor() {
    autoBind(this)
  }

  createSnippet(createSnippet: CreateSnippet): Promise<Snippet> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.createSnippet(createSnippet)), DELAY)
    })
  }

  getSnippetById(id: string): Promise<Snippet | undefined> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.getSnippetById(id)), DELAY)
    })
  }

  /** Filters by relation, name, language and compliance, and sorts, like snippets does. */
  listSnippetDescriptors(page: number, pageSize: number, filters: SnippetListFilters = {}): Promise<PaginatedSnippets> {
    const name = filters.name?.trim().toLowerCase()
    const {field, direction} = filters.sort ?? DEFAULT_SNIPPET_SORT
    const key = (snippet: Snippet) => String(field === 'name' || field === 'language' || field === 'compliance' ? snippet[field] : snippet.name)
    const matching = this.fakeStore.listSnippetDescriptors()
        .filter(snippet => filters.relation !== 'owned' || snippet.ownerId === FAKE_USER_ID)
        .filter(snippet => filters.relation !== 'shared' || snippet.ownerId !== FAKE_USER_ID)
        .filter(snippet => !name || snippet.name.toLowerCase().includes(name))
        .filter(snippet => !filters.language || snippet.language === filters.language)
        .filter(snippet => !filters.compliance || snippet.compliance === filters.compliance)
        .sort((a, b) => key(a).localeCompare(key(b)) * (direction === 'asc' ? 1 : -1))
    const response: PaginatedSnippets = {
      page: page,
      page_size: pageSize,
      count: matching.length,
      snippets: matching.slice(page * pageSize, (page + 1) * pageSize)
    }

    return new Promise(resolve => {
      setTimeout(() => resolve(response), DELAY)
    })
  }

  updateSnippetById(id: string, updateSnippet: UpdateSnippet): Promise<Snippet> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.updateSnippet(id, updateSnippet)), DELAY)
    })
  }

  getUserFriends(name: string = "", page: number = 0, pageSize: number = 10): Promise<PaginatedUsers> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.getUserFriends(name,page,pageSize)), DELAY)
    })
  }

  shareSnippet(snippetId: string): Promise<Snippet> {
    return new Promise(resolve => {
      // @ts-expect-error, it will always find it in the fake store
      setTimeout(() => resolve(this.fakeStore.getSnippetById(snippetId)), DELAY)
    })
  }

  getFormatRules(): Promise<Rule[]> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.getFormatRules()), DELAY)
    })
  }

  getLintingRules(): Promise<Rule[]> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.getLintingRules()), DELAY)
    })
  }

  formatSnippet(snippetContent: string): Promise<string> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.formatSnippet(snippetContent)), DELAY)
    })
  }

  // The fake store keeps one list of test cases for every snippet.
  getTestCases(): Promise<TestCase[]> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.getTestCases()), DELAY)
    })
  }

  postTestCase(_snippetId: string, testCase: TestCase): Promise<TestCase> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.postTestCase(testCase)), DELAY)
    })
  }

  removeTestCase(_snippetId: string, id: string): Promise<string> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.removeTestCase(id)), DELAY)
    })
  }

  /** Prints the expected outputs one by one, as the backend streams them, then passes or fails. */
  async testSnippet(_snippetId: string, testCase: Partial<TestCase>, onOutput?: (line: string) => void): Promise<TestRunResult> {
    const outputs = testCase.output ?? []
    for (const line of outputs) {
      await new Promise(resolve => setTimeout(resolve, DELAY / 2))
      onOutput?.(line)
    }
    await new Promise(resolve => setTimeout(resolve, DELAY / 2))
    return {result: this.fakeStore.testSnippet(), outputs}
  }

  deleteSnippet(id: string): Promise<string> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.deleteSnippet(id)), DELAY)
    })
  }

  getFileTypes(): Promise<FileType[]> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.getFileTypes()), DELAY)
    })
  }

  modifyFormatRule(newRules: Rule[]): Promise<Rule[]> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.modifyFormattingRule(newRules)), DELAY)
    })
  }

  modifyLintingRule(newRules: Rule[]): Promise<Rule[]> {
    return new Promise(resolve => {
      setTimeout(() => resolve(this.fakeStore.modifyLintingRule(newRules)), DELAY)
    })
  }

  downloadSnippet(id: string, formatted: boolean): Promise<SnippetFile> {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        const snippet = this.fakeStore.getSnippetById(id)
        if (!snippet) return reject(new Error("Snippet not found"))
        const content = formatted ? this.fakeStore.formatSnippet(snippet.content) : snippet.content
        resolve({fileName: `${snippet.name}.${snippet.extension}`, content})
      }, DELAY)
    })
  }
}
