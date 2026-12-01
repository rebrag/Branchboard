import { http } from './http'
import type { DemoResetResponse } from './types'

export const demoApi = {
  /** Wipes the database and reloads the fictional seed data. */
  reset() {
    return http.post<DemoResetResponse>('/api/demo/reset')
  },
}
