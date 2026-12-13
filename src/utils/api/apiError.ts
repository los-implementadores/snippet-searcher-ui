import {AxiosError} from "axios";
import {BackendViolation} from "./backendTypes.ts";

/**
 * Error thrown by the real adapter. The services answer RFC 7807 (`application/problem+json`);
 * `message` is the problem's `detail`, followed by the violations when there are any (snippets
 * answers 422 with `violations` for an invalid snippet, printscript's /format with the same list).
 */
export class ApiError extends Error {
  readonly status?: number
  readonly violations: BackendViolation[]

  constructor(message: string, status?: number, violations: BackendViolation[] = []) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.violations = violations
  }
}

type ProblemBody = {
  title?: string
  detail?: string
  violations?: BackendViolation[]
}

export const formatViolation = (v: BackendViolation) =>
    `${v.line}:${v.column} ${v.rule}${v.message ? `: ${v.message}` : ""}`

export const toApiError = (error: unknown): ApiError => {
  if (error instanceof ApiError) return error
  if (error instanceof AxiosError) {
    const status = error.response?.status
    const body = error.response?.data as ProblemBody | string | undefined
    const problem = typeof body === "object" && body !== null ? body : undefined
    const violations = Array.isArray(problem?.violations) ? problem.violations : []
    const base = problem?.detail || problem?.title || defaultMessage(status, error.message)
    const message = violations.length
        ? `${base}\n${violations.map(formatViolation).join("\n")}`
        : base
    return new ApiError(message, status, violations)
  }
  return new ApiError(error instanceof Error ? error.message : String(error))
}

const defaultMessage = (status: number | undefined, fallback: string) => {
  switch (status) {
    case undefined:
      return `Network error: ${fallback}`
    case 401:
      return "Your session expired, log in again"
    case 403:
      return "You can't do that with this snippet"
    case 404:
      return "Not found"
    default:
      return `Request failed (${status})`
  }
}
