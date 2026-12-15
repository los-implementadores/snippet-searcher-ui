import {Alert, OutlinedInput} from "@mui/material";
import {highlight, languages} from "prismjs";
import Editor from "react-simple-code-editor";
import {Bòx} from "../components/snippet-table/SnippetBox.tsx";
import {useEffect, useRef, useState} from "react";
import {useAuth0} from "@auth0/auth0-react";
import {config} from "../config.ts";
import {InteractiveRun, RunError, startInteractiveRun} from "../utils/api/interactiveRun.ts";
import {TokenProvider} from "../utils/api/realSnippetOperations.ts";

type SnippetExecutionProps = {
  snippetId: string
  /** While true the snippet runs; turning it false stops the run. */
  running: boolean
  /** The run ended by itself (finished or failed). */
  onStopped: () => void
}

type Status =
    | { kind: "idle" }
    | { kind: "running" }
    | { kind: "finished", error?: RunError }
    | { kind: "failed", reason: string }

/**
 * The console of an interactive run (US 10): shows what the snippet prints as it prints it, and
 * lets the user type an input when the snippet asks for one (`readInput`).
 */
export const SnippetExecution = ({snippetId, running, onStopped}: SnippetExecutionProps) => {
  const {getAccessTokenSilently} = useAuth0()
  const [input, setInput] = useState<string>("")
  const [output, setOutput] = useState<string[]>([]);
  const [awaitingInput, setAwaitingInput] = useState(false)
  const [status, setStatus] = useState<Status>({kind: "idle"})
  const run = useRef<InteractiveRun>()
  const stopped = useRef(onStopped)
  stopped.current = onStopped

  useEffect(() => {
    if (!running) {
      return
    }
    if (config.useMocks) {
      setStatus({kind: "failed", reason: "Running a snippet needs the backend (VITE_USE_MOCKS is on)"})
      stopped.current()
      return
    }
    setOutput([])
    setAwaitingInput(false)
    setStatus({kind: "running"})
    const current = startInteractiveRun(config.backendUrl, snippetId, getAccessTokenSilently as TokenProvider, {
      onOutput: (line) => setOutput(lines => [...lines, line]),
      onInputRequested: () => setAwaitingInput(true),
      onFinished: (error) => {
        setAwaitingInput(false)
        setStatus({kind: "finished", error})
        stopped.current()
      },
      onFailed: (reason) => {
        setAwaitingInput(false)
        setStatus({kind: "failed", reason})
        stopped.current()
      },
    })
    run.current = current
    // Stopping, leaving the page or running again closes the socket, which stops the run.
    return () => {
      current.close()
      setAwaitingInput(false)
      run.current = undefined
    }
  }, [running, snippetId, getAccessTokenSilently])

  const code = output.join("\n")

  const handleEnter = (event: { key: string }) => {
    if (event.key === 'Enter' && awaitingInput) {
      run.current?.sendInput(input)
      setOutput(lines => [...lines, `> ${input}`])
      setAwaitingInput(false)
      setInput("")
    }
  };

  return (
      <>
        <Bòx flex={1} overflow={"none"} minHeight={200} bgcolor={'black'} color={'white'} code={code}>
          <Editor
              value={code}
              padding={10}
              data-testid="snippet-output"
              onValueChange={() => undefined}
              readOnly
              highlight={(code) => highlight(code, languages.js, 'javascript')}
              style={{
                fontFamily: "monospace",
                fontSize: 17,
              }}
          />
        </Bòx>
        <OutlinedInput
            onKeyDown={handleEnter}
            value={input}
            onChange={e => setInput(e.target.value)}
            disabled={!awaitingInput}
            placeholder={awaitingInput ? "Type an input and press Enter" : "Run the snippet to type its inputs here"}
            fullWidth
        />
        {status.kind === "finished" && (status.error
            ? <Alert severity="error" data-testid="run-status">{status.error.rule}: {status.error.message}</Alert>
            : <Alert severity="success" data-testid="run-status">Finished</Alert>)}
        {status.kind === "failed" && <Alert severity="warning" data-testid="run-status">{status.reason}</Alert>}
      </>
  )
}
