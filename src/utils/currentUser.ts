import {useAuth0} from "@auth0/auth0-react";
import {config} from "../config.ts";
import {FAKE_USER_ID} from "./mock/fakeSnippetStore.ts";
import {Snippet} from "./snippet.ts";

/**
 * Auth0 id (`sub`) of the logged-in user: the same id the services store as a snippet's owner.
 * With `VITE_USE_MOCKS=true` there is no login, so it is the fake user.
 */
export const useCurrentUserId = (): string | undefined => {
  const {user} = useAuth0()
  return config.useMocks ? FAKE_USER_ID : user?.sub
}

/**
 * Whether the logged-in user owns the snippet. Only the owner can change, share or delete it, and
 * add, change or remove its tests; the users it was shared with can read it and run it and its
 * tests. snippets answers 403 to the rest: this only hides what would fail.
 */
export const useIsSnippetOwner = (snippet?: Snippet): boolean => {
  const userId = useCurrentUserId()
  return !!snippet && !!userId && snippet.ownerId === userId
}
