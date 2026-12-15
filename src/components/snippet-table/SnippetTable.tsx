import {
  Box,
  Button,
  IconButton,
  InputBase,
  Menu,
  MenuItem,
  styled,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow
} from "@mui/material";
import {AddSnippetModal} from "./AddSnippetModal.tsx";
import {useRef, useState} from "react";
import {Add, ArrowDownward, ArrowUpward, Search} from "@mui/icons-material";
import {LoadingSnippetRow, SnippetRow} from "./SnippetRow.tsx";
import {
  ComplianceFilter,
  CreateSnippetWithLang,
  DEFAULT_SNIPPET_SORT,
  getFileLanguage,
  Snippet,
  SnippetListFilters,
  SnippetRelation,
  SnippetSortField,
} from "../../utils/snippet.ts";
import {usePaginationContext} from "../../contexts/paginationContext.tsx";
import {useSnackbarContext} from "../../contexts/snackbarContext.tsx";
import {useGetFileTypes} from "../../utils/queries.tsx";

type SnippetTableProps = {
  handleClickSnippet: (id: string) => void;
  snippets?: Snippet[];
  loading: boolean;
  handleSearchSnippet: (snippetName: string) => void;
  filters: Omit<SnippetListFilters, 'name'>;
  onFiltersChange: (filters: Omit<SnippetListFilters, 'name'>) => void;
}

const COMPLIANCE_OPTIONS: { value: ComplianceFilter, label: string }[] = [
  {value: 'compliant', label: 'Compliant'},
  {value: 'not-compliant', label: 'Not compliant'},
  {value: 'pending', label: 'Pending'},
]

const SORT_OPTIONS: { value: SnippetSortField, label: string }[] = [
  {value: 'name', label: 'Name'},
  {value: 'language', label: 'Language'},
  {value: 'compliance', label: 'Conformance'},
  {value: 'createdAt', label: 'Created'},
  {value: 'updatedAt', label: 'Last updated'},
]

export const SnippetTable = (props: SnippetTableProps) => {
  const {snippets, handleClickSnippet, loading, handleSearchSnippet, filters, onFiltersChange} = props;
  const sort = filters.sort ?? DEFAULT_SNIPPET_SORT
  const [addModalOpened, setAddModalOpened] = useState(false);
  const [popoverMenuOpened, setPopoverMenuOpened] = useState(false)
  const [snippet, setSnippet] = useState<CreateSnippetWithLang | undefined>()

  const popoverRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const {page, page_size: pageSize, count, handleChangePageSize, handleGoToPage} = usePaginationContext()
  const {createSnackbar} = useSnackbarContext()
  const {data: fileTypes} = useGetFileTypes();

  const handleLoadSnippet = async (target: EventTarget & HTMLInputElement) => {
    const files = target.files
    if (!files || !files.length) {
      createSnackbar('error',"Please select at leat one file")
      return
    }
    const file = files[0]
    const splitName = file.name.split(".")
    const fileType = getFileLanguage(fileTypes ?? [], splitName.at(-1))
    if (!fileType) {
      createSnackbar('error', `File type ${splitName.at(-1)} not supported`)
      return
    }
    file.text().then((text) => {
      setSnippet({
        name: splitName[0],
        content: text,
        language: fileType.language,
        extension: fileType.extension
      })
    }).catch(e => {
      console.error(e)
    }).finally(() => {
      setAddModalOpened(true)
      target.value = ""
    })
  }

  function handleClickMenu() {
    setPopoverMenuOpened(false)
  }

  return (
      <>
        <Box display="flex" flexDirection="row" justifyContent="space-between">
          <Box sx={{background: 'white', width: '30%', display: 'flex'}}>
            <InputBase
                sx={{ml: 1, flex: 1}}
                placeholder="Search by name"
                inputProps={{'aria-label': 'search', 'data-testid': 'snippet-search'}}
                onChange={e => handleSearchSnippet(e.target.value)}
            />
            <IconButton type="button" sx={{p: '10px'}} aria-label="search">
              <Search/>
            </IconButton>
          </Box>
          <Button ref={popoverRef} variant="contained" disableRipple sx={{boxShadow: 0}} data-testid="add-snippet-button"
                  onClick={() => setPopoverMenuOpened(true)}>
            <Add/>
            Add Snippet
          </Button>
        </Box>
        <Box display="flex" flexDirection="row" flexWrap="wrap" alignItems="center" gap={2} mt={2}
             data-testid="snippet-filters">
          <ToggleButtonGroup size="small" exclusive value={filters.relation ?? 'all'} aria-label="snippets to show"
                             onChange={(_, relation: SnippetRelation | null) =>
                                 relation && onFiltersChange({...filters, relation})}>
            <ToggleButton value="all">All</ToggleButton>
            <ToggleButton value="owned">Mine</ToggleButton>
            <ToggleButton value="shared">Shared with me</ToggleButton>
          </ToggleButtonGroup>
          <TextField select size="small" label="Language" sx={{minWidth: 140, background: 'white'}}
                     value={filters.language ?? ''}
                     onChange={e => onFiltersChange({...filters, language: e.target.value || undefined})}>
            <MenuItem value="">Any</MenuItem>
            {fileTypes?.map(fileType => (
                <MenuItem key={fileType.language} value={fileType.language}>{fileType.language}</MenuItem>
            ))}
          </TextField>
          <TextField select size="small" label="Conformance" sx={{minWidth: 160, background: 'white'}}
                     value={filters.compliance ?? ''}
                     onChange={e => onFiltersChange({
                       ...filters,
                       compliance: (e.target.value || undefined) as ComplianceFilter | undefined,
                     })}>
            <MenuItem value="">Any</MenuItem>
            {COMPLIANCE_OPTIONS.map(option => (
                <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
            ))}
          </TextField>
          <Box display="flex" alignItems="center" gap={0.5}>
            <TextField select size="small" label="Sort by" sx={{minWidth: 150, background: 'white'}}
                       value={sort.field}
                       onChange={e => onFiltersChange({
                         ...filters,
                         sort: {...sort, field: e.target.value as SnippetSortField},
                       })}>
              {SORT_OPTIONS.map(option => (
                  <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
              ))}
            </TextField>
            <Tooltip title={sort.direction === 'asc' ? 'Ascending' : 'Descending'}>
              <IconButton aria-label="sort direction"
                          onClick={() => onFiltersChange({
                            ...filters,
                            sort: {...sort, direction: sort.direction === 'asc' ? 'desc' : 'asc'},
                          })}>
                {sort.direction === 'asc' ? <ArrowUpward/> : <ArrowDownward/>}
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
        <Table size="medium" sx={{borderSpacing: "0 10px", borderCollapse: "separate"}} data-testid="snippet-table">
          <TableHead>
            <TableRow sx={{fontWeight: 'bold'}}>
              <StyledTableCell sx={{fontWeight: "bold"}}>Name</StyledTableCell>
              <StyledTableCell sx={{fontWeight: "bold"}}>Language</StyledTableCell>
              <StyledTableCell sx={{fontWeight: "bold"}}>Author</StyledTableCell>
              <StyledTableCell sx={{fontWeight: "bold"}}>Conformance</StyledTableCell>
            </TableRow>
          </TableHead>
          <TableBody>{
            loading ? (
                <>
                  {Array.from({length: 10}).map((_, index) => (
                      <LoadingSnippetRow key={index}/>
                  ))}
                </>
            ) : (
                <>
                  {
                      snippets && snippets.map((snippet) => (
                          <SnippetRow data-testid={"snippet-row"}
                                      onClick={() => handleClickSnippet(snippet.id)} key={snippet.id} snippet={snippet}/>
                      ))
                  }
                </>
            )
          }
          </TableBody>
          <TablePagination count={count} page={page} rowsPerPage={pageSize}
                           onPageChange={(_, page) => handleGoToPage(page)}
                           onRowsPerPageChange={e => handleChangePageSize(Number(e.target.value))}/>
        </Table>
        <AddSnippetModal defaultSnippet={snippet} open={addModalOpened}
                         onClose={() => setAddModalOpened(false)}/>
        <Menu anchorEl={popoverRef.current} open={popoverMenuOpened} onClick={handleClickMenu}>
          <MenuItem onClick={() => setAddModalOpened(true)} data-testid="create-snippet-option">Create snippet</MenuItem>
          <MenuItem onClick={() => inputRef?.current?.click()} data-testid="load-snippet-option">Load snippet from file</MenuItem>
        </Menu>
        <input hidden type={"file"} ref={inputRef} multiple={false} data-testid={"upload-file-input"}
               onChange={e => handleLoadSnippet(e?.target)}/>
      </>
  )
}


export const StyledTableCell = styled(TableCell)`
    border: 0;
    align-items: center;
`
