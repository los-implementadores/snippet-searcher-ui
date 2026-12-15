import {Alert, Box, CircularProgress, Divider, Tab, Tabs, Typography} from "@mui/material";
import {ModalWrapper} from "../common/ModalWrapper.tsx";
import {SyntheticEvent, useState} from "react";
import {AddRounded} from "@mui/icons-material";
import {useGetTestCases, usePostTestCase, useRemoveTestCase} from "../../utils/queries.tsx";
import {TabPanel} from "./TabPanel.tsx";
import {queryClient} from "../../App.tsx";
import {TestCase} from "../../types/TestCase.ts";
import {useSnackbarContext} from "../../contexts/snackbarContext.tsx";

type TestSnippetModalProps = {
    snippetId: string
    open: boolean
    onClose: () => void
    /** Only the snippet's owner can add, change or remove its tests. The users it was shared with can run them. */
    canEdit: boolean
}

export const TestSnippetModal = ({snippetId, open, onClose, canEdit}: TestSnippetModalProps) => {
    const [value, setValue] = useState(0);
    const {createSnackbar} = useSnackbarContext();

    const {data: testCases, isLoading, error} = useGetTestCases(snippetId);
    const refreshTestCases = () => queryClient.invalidateQueries(['testCases', snippetId]);
    const {mutate: postTestCase} = usePostTestCase(snippetId, {onSuccess: refreshTestCases});
    const {mutate: removeTestCase} = useRemoveTestCase(snippetId, {onSuccess: refreshTestCases});
    const showError = (error: Error) => createSnackbar('error', error.message);
    const saveTestCase = (testCase: Partial<TestCase>) => postTestCase(testCase, {onError: showError});
    const deleteTestCase = (id: string) => removeTestCase(id, {onError: showError});

    const handleChange = (_: SyntheticEvent, newValue: number) => {
        setValue(newValue);
    };

    const newTestIndex = testCases?.length ?? 0;

    return (
        <ModalWrapper open={open} onClose={onClose}>
            <Typography variant={"h5"}>Test snippet</Typography>
            {!canEdit && (
                <Alert severity="info" data-testid="tests-read-only">
                    Shared snippet: tests are read-only. Only the owner can add, change or remove them. You can run existing tests.
                </Alert>
            )}
            <Divider/>
            {isLoading ? (
                <CircularProgress aria-label="Loading tests"/>
            ) : error ? (
                <Alert severity="error">{error.message}</Alert>
            ) : !canEdit && testCases?.length === 0 ? (
                <Typography mt={2}>This snippet has no tests yet.</Typography>
            ) : (
                <Box mt={2} display="flex">
                    <Tabs
                        orientation="vertical"
                        variant="scrollable"
                        value={value}
                        onChange={handleChange}
                        aria-label="Vertical tabs example"
                        sx={{borderRight: 1, borderColor: 'divider'}}
                    >
                        {testCases?.map((testCase) => (
                            <Tab key={testCase.id} label={testCase.name}/>
                        ))}
                        {canEdit && (
                            <Tab icon={<AddRounded/>} value={newTestIndex} aria-label="Add test" data-testid="add-test-button"/>
                        )}
                    </Tabs>
                    {testCases?.map((testCase, index) => (
                        <TabPanel key={testCase.id} snippetId={snippetId} index={index} value={value} test={testCase}
                                  setTestCase={canEdit ? saveTestCase : undefined}
                                  removeTestCase={canEdit ? deleteTestCase : undefined}
                        />
                    ))}
                    {canEdit && (
                        <TabPanel snippetId={snippetId} index={newTestIndex} value={value}
                                  setTestCase={saveTestCase}
                        />
                    )}
                </Box>
            )}
        </ModalWrapper>
    )
}
