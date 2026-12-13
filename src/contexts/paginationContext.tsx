import {createContext, useContext} from 'react'

export type PaginationContextType = {
  page: number,
  page_size: number,
  count: number,
  handleGoToPage: (page: number) => void,
  handleChangePageSize: (page: number) => void,
  handleChangeCount: (page: number) => void,
}

export const defaultPagination = {
  page: 0,
  page_size: 10,
  count: 10
}

// @ts-expect-error: the provider always passes a value, so the null default is never read
export const PaginationContext = createContext<PaginationContextType>(null)

export const usePaginationContext = (): PaginationContextType => useContext(PaginationContext)
