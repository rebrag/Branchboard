import { http } from './http'
import type { FollowUpTask, TaskStatus, UpdateFollowUpTaskRequest } from './types'

export const tasksApi = {
  updateStatus(id: number, status: TaskStatus) {
    const request: UpdateFollowUpTaskRequest = { status }
    return http.patch<FollowUpTask>(`/api/tasks/${id}`, request)
  },
}
