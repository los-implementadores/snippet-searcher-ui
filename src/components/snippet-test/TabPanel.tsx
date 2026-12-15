import {useState} from "react";
import {TestCase} from "../../types/TestCase.ts";
import {Alert, Autocomplete, Box, Button, Chip, CircularProgress, TextField, Typography} from "@mui/material";
import {BugReport, Delete, Save} from "@mui/icons-material";
import {useTestSnippet} from "../../utils/queries.tsx";
import {useSnackbarContext} from "../../contexts/snackbarContext.tsx";

type TabPanelProps = {
    snippetId: string;
    index: number;
    value: number;
    test?: TestCase;
    /** Saves the test. Without it the test is read-only: the user doesn't own the snippet, but can run it. */
    setTestCase?: (test: Partial<TestCase>) => void;
    removeTestCase?: (testIndex: string) => void;
}

export const TabPanel = ({snippetId, value, index, test: initialTest, setTestCase, removeTestCase}: TabPanelProps) => {
    const [testData, setTestData] = useState<Partial<TestCase> | undefined>(initialTest);
    const readOnly = !setTestCase;

    const {mutate: testSnippet, data, isLoading: running, reset} = useTestSnippet(snippetId);
    const {createSnackbar} = useSnackbarContext();
    // What the snippet printed in the current run, line by line as it arrives (US 9).
    const [output, setOutput] = useState<string[]>([]);
    const [ranOnce, setRanOnce] = useState(false);

    const runTest = () => {
        reset();
        setOutput([]);
        setRanOnce(true);
        testSnippet(
            {testCase: testData ?? {}, onOutput: (line) => setOutput(lines => [...lines, line])},
            {onError: (error) => createSnackbar('error', error.message)},
        );
    };


    return (
        <div
            role="tabpanel"
            hidden={value !== index}
            id={`vertical-tabpanel-${index}`}
            aria-labelledby={`vertical-tab-${index}`}
            style={{width: '100%', height: '100%'}}
        >
            {value === index && (
                <Box sx={{px: 3}} display="flex" flexDirection="column" gap={2}>
                    <Box display="flex" flexDirection="column" gap={1}>
                        <Typography fontWeight="bold">Name</Typography>
                        <TextField size="small" value={testData?.name} InputProps={{readOnly}}
                                   onChange={(e) => setTestData({...testData, name: e.target.value})}/>
                    </Box>
                    <Box display="flex" flexDirection="column" gap={1}>
                        <Typography fontWeight="bold">Input</Typography>
                        <Autocomplete
                            multiple
                            size="small"
                            id="tags-filled"
                            freeSolo
                            readOnly={readOnly}
                            value={testData?.input ?? []}
                            onChange={(_, value) => setTestData({...testData, input: value})}
                            renderTags={(value: readonly string[], getTagProps) =>
                                value.map((option: string, index: number) => (
                                    <Chip variant="outlined" label={option} {...getTagProps({index})} />
                                ))
                            }
                            renderInput={(params) => (
                                <TextField
                                    {...params}
                                />
                            )}
                            options={[]}
                        />
                    </Box>
                    <Box display="flex" flexDirection="column" gap={1}>
                        <Typography fontWeight="bold">Output</Typography>
                        <Autocomplete
                            multiple
                            size="small"
                            id="tags-filled"
                            freeSolo
                            readOnly={readOnly}
                            value={testData?.output ?? []}
                            onChange={(_, value) => setTestData({...testData, output: value})}
                            renderTags={(value: readonly string[], getTagProps) =>
                                value.map((option: string, index: number) => (
                                    <Chip variant="outlined" label={option} {...getTagProps({index})} />
                                ))
                            }
                            renderInput={(params) => (
                                <TextField
                                    {...params}
                                />
                            )}
                            options={[]}
                        />
                    </Box>
                    <Box display="flex" flexDirection="row" gap={1}>
                        {
                            (testData?.id && removeTestCase) && (
                            <Button onClick={() => removeTestCase(testData?.id ?? "")} variant={"outlined"} color={"error"}
                                    startIcon={<Delete/>}>
                                Remove
                            </Button>)
                        }
                        {setTestCase && (
                            <Button disabled={!testData?.name} onClick={() => setTestCase(testData ?? {})} variant={"outlined"} startIcon={<Save/>}>
                                Save
                            </Button>
                        )}
                        <Button onClick={runTest} disabled={running} variant={"contained"}
                                startIcon={running ? <CircularProgress size={16} color="inherit"/> : <BugReport/>}
                                disableElevation>
                            {running ? "Running..." : "Test"}
                        </Button>
                        {data && (data.result === "success" ? <Chip label="Pass" color="success"/> :
                            <Chip label="Fail" color="error"/>)}
                    </Box>
                    {ranOnce && (
                        <Box display="flex" flexDirection="column" gap={1}>
                            <Typography fontWeight="bold">Run output</Typography>
                            <Box component="pre" data-testid="test-run-output" m={0} p={1.5} minHeight={80} maxHeight={240}
                                 overflow="auto" bgcolor="black" color="white" borderRadius={1}
                                 sx={{fontFamily: "monospace", fontSize: 14, whiteSpace: "pre-wrap"}}>
                                {output.length > 0 ? output.join("\n") : (running ? "Waiting for output..." : "(no output)")}
                            </Box>
                            {data?.error && <Alert severity="error">{data.error}</Alert>}
                        </Box>
                    )}
                </Box>
            )}
        </div>
    );
}