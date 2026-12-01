import { http } from './http'
import type {
  CreateFollowUpTaskRequest,
  CustomerDetail,
  CustomerSearchParams,
  CustomerSummary,
  FollowUpTask,
  Interaction,
  LogInteractionRequest,
  OpenAccountRequest,
  OpenAccountResponse,
  PagedResult,
} from './types'

export const customersApi = {
  /** Search by name, email or phone. An empty search lists everyone. */
  search(params: CustomerSearchParams = {}, signal?: AbortSignal) {
    return http.get<PagedResult<CustomerSummary>>('/api/customers', {
      query: { search: params.search, page: params.page, pageSize: params.pageSize },
      signal,
    })
  },

  /** Full profile: accounts, interactions (newest first) and follow-up tasks. */
  get(id: number, signal?: AbortSignal) {
    return http.get<CustomerDetail>(`/api/customers/${id}`, { signal })
  },

  logInteraction(id: number, request: LogInteractionRequest) {
    return http.post<Interaction>(`/api/customers/${id}/interactions`, request)
  },

  addTask(id: number, request: CreateFollowUpTaskRequest) {
    return http.post<FollowUpTask>(`/api/customers/${id}/tasks`, request)
  },

  /** The account-opening submission. Creates the account and its timeline entry. */
  openAccount(id: number, request: OpenAccountRequest) {
    return http.post<OpenAccountResponse>(`/api/customers/${id}/accounts`, request)
  },
}
