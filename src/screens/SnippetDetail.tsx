import {useEffect, useState} from "react";
import Editor from "react-simple-code-editor";
import {highlight, languages} from "prismjs";
import "prismjs/components/prism-clike";
import "prismjs/components/prism-javascript";
import "prismjs/themes/prism-okaidia.css";
import {Alert, Box, CircularProgress, IconButton, ListItemText, Menu, MenuItem, Tooltip, Typography} from "@mui/material";
import CloseIcon from '@mui/icons-material/Close';
import {
  useUpdateSnippetById
} from "../utils/queries.tsx";
import {useDownloadSnippet, useFormatSnippet, useGetSnippetById, useShareSnippet} from "../utils/queries.tsx";
import {Bòx} from "../components/snippet-table/SnippetBox.tsx";
import {BugReport, Delete, Download, PlayArrow, Save, Share, StopRounded} from "@mui/icons-material";
import {ShareSnippetModal} from "../components/snippet-detail/ShareSnippetModal.tsx";
import {TestSnippetModal} from "../components/snippet-test/TestSnippetModal.tsx";
import {Snippet, SnippetFile} from "../utils/snippet.ts";
import {SnippetExecution} from "./SnippetExecution.tsx";
import ReadMoreIcon from '@mui/icons-material/ReadMore';
import {queryClient} from "../App.tsx";
import {DeleteConfirmationModal} from "../components/snippet-detail/DeleteConfirmationModal.tsx";
import {useSnackbarContext} from "../contexts/snackbarContext.tsx";
import {useIsSnippetOwner} from "../utils/currentUser.ts";

type SnippetDetailProps = {
  id: string;
  handleCloseModal: () => void;
}

/** Saves a file through a temporary link: the browser's own download, with the given name. */
const saveFile = ({fileName, content}: SnippetFile) => {
  const url = URL.createObjectURL(new Blob([content], {type: 'text/plain;charset=utf-8'}))
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

/**
 * Downloads the saved snippet from snippets (US 13), as it was written or in its formatted
 * version. Unsaved changes in the editor are not part of it.
 */
const DownloadButton = ({snippet}: { snippet?: Snippet }) => {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const {mutate: downloadSnippet, isLoading} = useDownloadSnippet()
  const {createSnackbar} = useSnackbarContext()
  if (!snippet) return null;

  const download = (formatted: boolean) => {
    setAnchor(null)
    downloadSnippet({id: snippet.id, formatted}, {
      onSuccess: saveFile,
      onError: (error) => createSnackbar('error', error.message),
    })
  }

  return (
      <>
        <Tooltip title={"Download (the saved version)"}>
          <span>
            <IconButton onClick={(event) => setAnchor(event.currentTarget)} disabled={isLoading}
                        aria-controls={anchor ? 'download-menu' : undefined} aria-haspopup="true">
              {isLoading ? <CircularProgress size={24}/> : <Download/>}
            </IconButton>
          </span>
        </Tooltip>
        <Menu id="download-menu" anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
          <MenuItem onClick={() => download(false)}>
            <ListItemText primary="Original" secondary="As it was written"/>
          </MenuItem>
          <MenuItem onClick={() => download(true)}>
            <ListItemText primary="Formatted" secondary="With the format rules applied"/>
          </MenuItem>
        </Menu>
      </>
  )
}

export const SnippetDetail = (props: SnippetDetailProps) => {
  const {id, handleCloseModal} = props;
  const [code, setCode] = useState(
      ""
  );
  const [shareModalOppened, setShareModalOppened] = useState(false)
  const [deleteConfirmationModalOpen, setDeleteConfirmationModalOpen] = useState(false)
  const [testModalOpened, setTestModalOpened] = useState(false);
  const [runSnippet, setRunSnippet] = useState(false);

  const {createSnackbar} = useSnackbarContext()
  const {data: snippet, isLoading} = useGetSnippetById(id);
  // The users it was shared with can read it and run it and its tests; the rest is the owner's.
  const isOwner = useIsSnippetOwner(snippet);
  const {mutate: shareSnippet, isLoading: loadingShare} = useShareSnippet()
  const {mutate: formatSnippet, isLoading: isFormatLoading, data: formatSnippetData} = useFormatSnippet()
  const {mutate: updateSnippet, isLoading: isUpdateSnippetLoading} = useUpdateSnippetById({onSuccess: () => {
    queryClient.invalidateQueries(['snippet', id])
    queryClient.invalidateQueries('listSnippets')
  }})

  useEffect(() => {
    if (snippet) {
      setCode(snippet.content);
    }
  }, [snippet]);

  useEffect(() => {
    if (formatSnippetData) {
      setCode(formatSnippetData)
    }
  }, [formatSnippetData])


  async function handleShareSnippet(userId: string) {
    shareSnippet({snippetId: id, userId}, {
      onSuccess: () => {
        setShareModalOppened(false)
        createSnackbar('success', 'Snippet shared')
      },
      onError: (error) => createSnackbar('error', error.message),
    })
  }

  return (
      <Box p={4} minWidth={'60vw'} data-testid="snippet-detail">
        <Box width={'100%'} p={2} display={'flex'} justifyContent={'flex-end'}>
          <CloseIcon style={{cursor: "pointer"}} onClick={handleCloseModal} data-testid="close-snippet-detail"/>
        </Box>
        {
          isLoading ? (<>
            <Typography fontWeight={"bold"} mb={2} variant="h4">Loading...</Typography>
            <CircularProgress/>
          </>) : <>
            <Typography variant="h4" fontWeight={"bold"} data-testid="snippet-detail-name">{snippet?.name ?? "Snippet"}</Typography>
            <Box display="flex" flexDirection="row" gap="8px" padding="8px">
              {isOwner && (
                <Tooltip title={"Share"}>
                  <IconButton onClick={() => setShareModalOppened(true)} data-testid="share-snippet-button">
                    <Share/>
                  </IconButton>
                </Tooltip>
              )}
              <Tooltip title={"Test"}>
                <IconButton onClick={() => setTestModalOpened(true)} data-testid="test-snippet-button">
                  <BugReport/>
                </IconButton>
              </Tooltip>
              <DownloadButton snippet={snippet}/>
              <Tooltip title={runSnippet ? "Stop run" : "Run (the saved version)"}>
                <IconButton onClick={() => setRunSnippet(!runSnippet)} data-testid="run-snippet-button">
                  {runSnippet ? <StopRounded/> : <PlayArrow/>}
                </IconButton>
              </Tooltip>
              <Tooltip title={"Format"}>
                <IconButton onClick={() => formatSnippet({content: code, version: snippet?.version}, {onError: (error) => createSnackbar('error', error.message)})} disabled={isFormatLoading} data-testid="format-snippet-button">
                  <ReadMoreIcon />
                </IconButton>
              </Tooltip>
              {isOwner && (<>
                <Tooltip title={"Save changes"}>
                  <IconButton color={"primary"} onClick={() => updateSnippet({id: id, updateSnippet: {content: code}}, {onError: (error) => createSnackbar('error', error.message)})} disabled={isUpdateSnippetLoading || snippet?.content === code} data-testid="save-snippet-button">
                    <Save />
                  </IconButton>
                </Tooltip>
                <Tooltip title={"Delete"}>
                  <IconButton onClick={() => setDeleteConfirmationModalOpen(true)} data-testid="delete-snippet-button">
                    <Delete color={"error"} />
                  </IconButton>
                </Tooltip>
              </>)}
            </Box>
            <Box display={"flex"} gap={2}>
              <Bòx flex={1} height={"fit-content"} overflow={"none"} minHeight={"500px"} bgcolor={'black'} color={'white'} code={code}>
                <Editor
                    value={code}
                    padding={10}
                    data-testid="snippet-detail-editor"
                    onValueChange={(code) => setCode(code)}
                    highlight={(code) => highlight(code, languages.js, "javascript")}
                    maxLength={1000}
                    style={{
                      minHeight: "500px",
                      fontFamily: "monospace",
                      fontSize: 17,
                    }}
                />
              </Bòx>
            </Box>
            <Box pt={1} flex={1} marginTop={2}>
              <Alert severity="info">Output</Alert>
              <SnippetExecution snippetId={id} running={runSnippet} onStopped={() => setRunSnippet(false)}/>
            </Box>
          </>
        }
        <ShareSnippetModal loading={loadingShare || isLoading} open={shareModalOppened}
                           onClose={() => setShareModalOppened(false)}
                           onShare={handleShareSnippet}/>
        <TestSnippetModal snippetId={id} open={testModalOpened} onClose={() => setTestModalOpened(false)} canEdit={isOwner}/>
        <DeleteConfirmationModal open={deleteConfirmationModalOpen} onClose={() => setDeleteConfirmationModalOpen(false)} id={snippet?.id ?? ""} setCloseDetails={handleCloseModal} />
      </Box>
  );
}

