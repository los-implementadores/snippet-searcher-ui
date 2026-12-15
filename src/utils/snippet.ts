import {Pagination} from "./pagination.ts";
import {FileType} from "../types/FileType.ts";

export type ComplianceEnum =
    'pending' |
    'failed' |
    'not-compliant' |
    'compliant'


export type CreateSnippet = {
  name: string;
  content: string;
  language: string;
  extension: string;
}

export type CreateSnippetWithLang = CreateSnippet & { language: string }

export type UpdateSnippet = {
  content: string
}

export type Snippet = CreateSnippet & {
  id: string
} & SnippetStatus

type SnippetStatus = {
  compliance: ComplianceEnum;
  /** The owner's name (Auth0 fills it with the email if they have none); their Auth0 id if unknown. */
  author: string;
  /** The owner's Auth0 id (`sub`). Only the owner can change, share or delete it, or its tests. */
  ownerId: string;
  /** Language version the snippet is written in (e.g. PrintScript "1.1"). */
  version?: string;
  description?: string;
  /** Lint rules the stored content breaks. */
  lintViolations?: SnippetViolation[];
}

export type SnippetViolation = {
  rule: string;
  message?: string;
  line: number;
  column: number;
}
/** A snippet ready to save to disk. `fileName` already carries the language's extension. */
export type SnippetFile = {
  fileName: string
  content: string
}

/** Which snippets to list, by how the user relates to them. */
export type SnippetRelation = 'all' | 'owned' | 'shared'

/** Compliance values a list can be filtered by ('failed' is only a UI fallback). */
export type ComplianceFilter = Exclude<ComplianceEnum, 'failed'>

export type SnippetSortField = 'name' | 'language' | 'compliance' | 'createdAt' | 'updatedAt'

export type SnippetSort = {
  field: SnippetSortField
  direction: 'asc' | 'desc'
}

/** Filters and order of the snippet list (US 5). Absent filters don't filter. */
export type SnippetListFilters = {
  name?: string
  relation?: SnippetRelation
  language?: string
  compliance?: ComplianceFilter
  sort?: SnippetSort
}

export const DEFAULT_SNIPPET_SORT: SnippetSort = {field: 'name', direction: 'asc'}

export type PaginatedSnippets = Pagination & {
  snippets: Snippet[]
}

export const getFileLanguage = (fileTypes: FileType[], fileExt?: string) => {
  return fileExt && fileTypes?.find(x => x.extension == fileExt)
}