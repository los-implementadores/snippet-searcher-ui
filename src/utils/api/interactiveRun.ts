import {TokenProvider} from "./realSnippetOperations.ts";

/** Why a run stopped, as the language service reports it (`rule` is e.g. `runtime-error`). */
export type RunError = {
  rule: string
  message: string
  line: number
  column: number
}

export type RunHandlers = {
  /** The snippet printed a line. The prompt of `readInput` arrives here too, as on a console. */
  onOutput: (line: string) => void
  /** The snippet waits at `readInput`: enable the input box. */
  onInputRequested: (prompt: string) => void
  /** The run ended: `error` is absent when it ran to the end. */
  onFinished: (error?: RunError) => void
  /** The socket closed without `finished`: no access, bad token, service down... */
  onFailed: (reason: string) => void
}

export type InteractiveRun = {
  sendInput: (value: string) => void
  /** Closes the socket, which stops the run in the language service. */
  close: () => void
}

type ServerMessage =
    | { type: "output", line: string }
    | { type: "input-requested", prompt: string }
    | { type: "finished", result: "success" | "error", error?: RunError }

const CLOSE_REASONS: Record<number, string> = {
  4401: "Your session expired: log in again",
  4404: "Snippet not found",
  1011: "The language service is unavailable",
}

/**
 * `ws(s)://<host>/api/snippets/{id}/run` from the API's base URL (`/api` behind the reverse proxy,
 * or an absolute `http(s)://` URL).
 */
export const runSocketUrl = (baseUrl: string, snippetId: string, location: Location = window.location) => {
  const path = `/snippets/${encodeURIComponent(snippetId)}/run`
  if (/^https?:\/\//.test(baseUrl)) {
    return baseUrl.replace(/^http/, "ws") + path
  }
  const scheme = location.protocol === "https:" ? "wss" : "ws"
  return `${scheme}://${location.host}${baseUrl}${path}`
}

/**
 * Runs a snippet while its user types the inputs (US 10), over the snippets service's WebSocket.
 * A browser cannot send `Authorization` when opening a WebSocket, so the token goes in the first
 * message. The service runs the saved version of the snippet.
 */
export const startInteractiveRun = (
    baseUrl: string,
    snippetId: string,
    getToken: TokenProvider,
    handlers: RunHandlers,
): InteractiveRun => {
  const socket = new WebSocket(runSocketUrl(baseUrl, snippetId))
  let finished = false
  let closedByUs = false

  socket.onopen = async () => {
    try {
      const token = await getToken()
      socket.send(JSON.stringify({type: "auth", token}))
    } catch {
      handlers.onFailed("Could not get your session token")
      socket.close()
    }
  }
  socket.onmessage = (event) => {
    let message: ServerMessage
    try {
      message = JSON.parse(event.data) as ServerMessage
    } catch {
      return
    }
    switch (message.type) {
      case "output":
        handlers.onOutput(message.line)
        break
      case "input-requested":
        handlers.onInputRequested(message.prompt)
        break
      case "finished":
        finished = true
        handlers.onFinished(message.result === "error" ? message.error : undefined)
        break
    }
  }
  socket.onclose = (event) => {
    if (!finished && !closedByUs) {
      handlers.onFailed(CLOSE_REASONS[event.code] ?? (event.reason || "The connection was lost"))
    }
  }

  return {
    sendInput: (value) => {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({type: "input", value}))
      }
    },
    close: () => {
      closedByUs = true
      socket.close()
    },
  }
}
