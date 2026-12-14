import {useMutation, UseMutationResult, useQuery} from 'react-query';
import {CreateSnippet, PaginatedSnippets, Snippet, SnippetFile, SnippetListFilters, UpdateSnippet} from './snippet.ts';
import {SnippetOperations} from "./snippetOperations.ts";
import {PaginatedUsers} from "./users.ts";
import {FakeSnippetOperations} from "./mock/fakeSnippetOperations.ts";
import {TestCase} from "../types/TestCase.ts";
import {FileType} from "../types/FileType.ts";
import {Rule} from "../types/Rule.ts";
import {useAuth0} from "@auth0/auth0-react";
import {RealSnippetOperations, TokenProvider} from "./api/realSnippetOperations.ts";
import {config} from "../config.ts";

// One adapter per token provider (Auth0 keeps getAccessTokenSilently stable), so every hook shares
// the same instance and its cache of languages.
const realOperations = new WeakMap<TokenProvider, SnippetOperations>()
let fakeOperations: SnippetOperations | undefined

const operationsFor = (getToken: TokenProvider): SnippetOperations => {
  if (config.useMocks) {
    fakeOperations ??= new FakeSnippetOperations()
    return fakeOperations
  }
  let operations = realOperations.get(getToken)
  if (!operations) {
    operations = new RealSnippetOperations({
      baseUrl: config.backendUrl,
      getToken,
      defaultLanguageVersion: config.defaultLanguageVersion,
    })
    realOperations.set(getToken, operations)
  }
  return operations
}

export const useSnippetsOperations = (): SnippetOperations => {
  const {getAccessTokenSilently} = useAuth0()
  return operationsFor(getAccessTokenSilently as TokenProvider)
}

export const useGetSnippets = (page: number = 0, pageSize: number = 10, filters: SnippetListFilters = {}) => {
  const snippetOperations = useSnippetsOperations()

  return useQuery<PaginatedSnippets, Error>(
      ['listSnippets', page, pageSize, filters],
      () => snippetOperations.listSnippetDescriptors(page, pageSize, filters),
      {keepPreviousData: true},
  );
};

export const useGetSnippetById = (id: string) => {
  const snippetOperations = useSnippetsOperations()

  return useQuery<Snippet | undefined, Error>(['snippet', id], () => snippetOperations.getSnippetById(id), {
    enabled: !!id, // This query will not execute until the id is provided
  });
};

export const useCreateSnippet = ({onSuccess}: {onSuccess: () => void}): UseMutationResult<Snippet, Error, CreateSnippet> => {
  const snippetOperations = useSnippetsOperations()

  return useMutation<Snippet, Error, CreateSnippet>(createSnippet => snippetOperations.createSnippet(createSnippet), {onSuccess});
};

export const useUpdateSnippetById = ({onSuccess}: {onSuccess: () => void}): UseMutationResult<Snippet, Error, {
  id: string;
  updateSnippet: UpdateSnippet
}> => {
  const snippetOperations = useSnippetsOperations()

  return useMutation<Snippet, Error, { id: string; updateSnippet: UpdateSnippet }>(
      ({id, updateSnippet}) => snippetOperations.updateSnippetById(id, updateSnippet),{
        onSuccess,
    }
  );
};

export const useGetUsers = (name: string = "", page: number = 0, pageSize: number = 10) => {
  const snippetOperations = useSnippetsOperations()

  return useQuery<PaginatedUsers, Error>(['users',name,page,pageSize], () => snippetOperations.getUserFriends(name,page, pageSize));
};

export const useShareSnippet = () => {
  const snippetOperations = useSnippetsOperations()

  return useMutation<Snippet, Error, { snippetId: string; userId: string }>(
      ({snippetId, userId}) => snippetOperations.shareSnippet(snippetId, userId)
  );
};


export const useGetTestCases = (snippetId: string) => {
  const snippetOperations = useSnippetsOperations()

  return useQuery<TestCase[] | undefined, Error>(['testCases', snippetId], () => snippetOperations.getTestCases(snippetId), {
    enabled: !!snippetId,
  });
};


export const usePostTestCase = (snippetId: string, {onSuccess}: {onSuccess?: () => void} = {}) => {
  const snippetOperations = useSnippetsOperations()

  return useMutation<TestCase, Error, Partial<TestCase>>(
      (tc) => snippetOperations.postTestCase(snippetId, tc),
      {onSuccess}
  );
};


export const useRemoveTestCase = (snippetId: string, {onSuccess}: {onSuccess: () => void}) => {
  const snippetOperations = useSnippetsOperations()

  return useMutation<string, Error, string>(
      ['removeTestCase', snippetId],
      (id) => snippetOperations.removeTestCase(snippetId, id),
      {
        onSuccess,
      }
  );
};

export type TestCaseResult = "success" | "fail"

/** How a test run ended: what the snippet printed and, if it stopped early, why. */
export type TestRunResult = {
  result: TestCaseResult
  outputs: string[]
  error?: string
}

export type RunTestCase = {
  testCase: Partial<TestCase>
  /** Called with each line the snippet prints, as it prints it. */
  onOutput?: (line: string) => void
}

export const useTestSnippet = (snippetId: string) => {
  const snippetOperations = useSnippetsOperations()

  return useMutation<TestRunResult, Error, RunTestCase>(
      ({testCase, onOutput}) => snippetOperations.testSnippet(snippetId, testCase, onOutput)
  )
}



export const useGetFormatRules = () => {
  const snippetOperations = useSnippetsOperations()

  return useQuery<Rule[], Error>('formatRules', () => snippetOperations.getFormatRules());
}

export const useModifyFormatRules = ({onSuccess}: {onSuccess: () => void}) => {
  const snippetOperations = useSnippetsOperations()

  return useMutation<Rule[], Error, Rule[]>(
      rule => snippetOperations.modifyFormatRule(rule),
      {onSuccess}
  );
}


export const useGetLintingRules = () => {
  const snippetOperations = useSnippetsOperations()

  return useQuery<Rule[], Error>('lintingRules', () => snippetOperations.getLintingRules());
}


export const useModifyLintingRules = ({onSuccess}: {onSuccess: () => void}) => {
  const snippetOperations = useSnippetsOperations()

  return useMutation<Rule[], Error, Rule[]>(
      rule => snippetOperations.modifyLintingRule(rule),
      {onSuccess}
  );
}

export const useFormatSnippet = () => {
  const snippetOperations = useSnippetsOperations()

  return useMutation<string, Error, { content: string; version?: string }>(
      ({content, version}) => snippetOperations.formatSnippet(content, version)
  );
}

export const useDeleteSnippet = ({onSuccess}: {onSuccess: () => void}) => {
  const snippetOperations = useSnippetsOperations()

  return useMutation<string, Error, string>(
      id => snippetOperations.deleteSnippet(id),
      {
        onSuccess,
      }
  );
}


export const useGetFileTypes = () => {
  const snippetOperations = useSnippetsOperations()

  return useQuery<FileType[], Error>('fileTypes', () => snippetOperations.getFileTypes());
}

export const useDownloadSnippet = () => {
  const snippetOperations = useSnippetsOperations()

  return useMutation<SnippetFile, Error, { id: string; formatted: boolean }>(
      ({id, formatted}) => snippetOperations.downloadSnippet(id, formatted)
  );
}
