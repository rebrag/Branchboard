import { http } from './http'
import type { Dashboard } from './types'

export const dashboardApi = {
  get(signal?: AbortSignal) {
    return http.get<Dashboard>('/api/dashboard', { signal })
  },
}
