import {createContext, useContext} from 'react'
import {AlertColor} from "@mui/material";

export type SnackBarType  = {
  severity: AlertColor,
  text: string
}

export type SnackbarContextType = {
  active: SnackBarType[],
  createSnackbar: (severity: AlertColor, text: string) => void
}


// @ts-expect-error: the provider always passes a value, so the null default is never read
export const SnackbarContext = createContext<SnackbarContextType>(null)

export const useSnackbarContext = (): SnackbarContextType => useContext(SnackbarContext)
