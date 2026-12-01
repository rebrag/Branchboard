import { defineStore } from 'pinia'

import { dashboardApi } from '@/api/dashboard'
import { tasksApi } from '@/api/tasks'
import type { Dashboard } from '@/api/types'
import { getErrorMessage } from '@/utils/errors'

import type { LoadStatus } from './types'

interface DashboardState {
  data: Dashboard | null
  status: LoadStatus
  error: string | null
  /** Tasks with a "mark done" request in flight. */
  pendingTaskIds: number[]
}

export const useDashboardStore = defineStore('dashboard', {
  state: (): DashboardState => ({
    data: null,
    status: 'idle',
    error: null,
    pendingTaskIds: [],
  }),

  actions: {
    /**
     * Loads the Today view. When data is already on screen it is refreshed in place
     * (no loading state, and a failed refresh keeps what is shown).
     */
    async load(): Promise<void> {
      const hadData = this.data !== null
      if (!hadData) this.status = 'loading'
      this.error = null

      try {
        this.data = await dashboardApi.get()
        this.status = 'ready'
      } catch (error) {
        if (!hadData) {
          this.status = 'error'
          this.error = getErrorMessage(error)
        }
      }
    },

    /** Marks a task done, removes it from the lists straight away, then reconciles counts. */
    async completeTask(taskId: number): Promise<void> {
      if (this.pendingTaskIds.includes(taskId)) return
      this.pendingTaskIds.push(taskId)

      try {
        await tasksApi.updateStatus(taskId, 'Done')

        if (this.data) {
          const wasDueToday = this.data.tasksDueToday.some((task) => task.id === taskId)
          const wasOverdue = this.data.overdueTasks.some((task) => task.id === taskId)
          this.data.tasksDueToday = this.data.tasksDueToday.filter((task) => task.id !== taskId)
          this.data.overdueTasks = this.data.overdueTasks.filter((task) => task.id !== taskId)
          if (wasDueToday) this.data.counts.tasksDueToday -= 1
          if (wasOverdue) this.data.counts.overdueTasks -= 1
          if (wasDueToday || wasOverdue) this.data.counts.openTasks -= 1
        }

        await this.load()
      } finally {
        this.pendingTaskIds = this.pendingTaskIds.filter((id) => id !== taskId)
      }
    },
  },
})
