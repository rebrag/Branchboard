import { defineStore } from 'pinia'

import { customersApi } from '@/api/customers'
import { isAbortError } from '@/api/http'
import type { CustomerSummary, PagedResult } from '@/api/types'
import { getErrorMessage } from '@/utils/errors'

import type { LoadStatus } from './types'

interface CustomersState {
  /** The search text the current results are for. */
  query: string
  page: number
  pageSize: number
  result: PagedResult<CustomerSummary> | null
  status: LoadStatus
  /** True while a newer search is in flight and older results are still displayed. */
  searching: boolean
  error: string | null
}

// Not reactive state: just the handle for cancelling a superseded request.
let inFlight: AbortController | null = null

export const useCustomersStore = defineStore('customers', {
  state: (): CustomersState => ({
    query: '',
    page: 1,
    pageSize: 10,
    result: null,
    status: 'idle',
    searching: false,
    error: null,
  }),

  actions: {
    /** Runs the search for the current query and page, cancelling any request it supersedes. */
    async search(): Promise<void> {
      inFlight?.abort()
      const controller = new AbortController()
      inFlight = controller

      if (this.result === null) this.status = 'loading'
      this.searching = true
      this.error = null

      try {
        const result = await customersApi.search(
          { search: this.query.trim(), page: this.page, pageSize: this.pageSize },
          controller.signal,
        )
        this.result = result
        this.status = 'ready'
      } catch (error) {
        if (isAbortError(error)) return
        this.result = null
        this.status = 'error'
        this.error = getErrorMessage(error)
      } finally {
        if (inFlight === controller) {
          inFlight = null
          this.searching = false
        }
      }
    },

    setQuery(query: string): Promise<void> {
      this.query = query
      this.page = 1
      return this.search()
    },

    setPage(page: number, pageSize: number): Promise<void> {
      this.page = page
      this.pageSize = pageSize
      return this.search()
    },
  },
})
