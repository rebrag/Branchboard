import { defineStore } from 'pinia'

import { customersApi } from '@/api/customers'
import { ApiError } from '@/api/http'
import { tasksApi } from '@/api/tasks'
import type {
  CreateFollowUpTaskRequest,
  CustomerDetail,
  FollowUpTask,
  Interaction,
  LogInteractionRequest,
  OpenAccountResponse,
  TaskStatus,
} from '@/api/types'
import { sortAccounts, sortInteractions, sortTasks } from '@/domain/sorting'
import { getErrorMessage } from '@/utils/errors'

import type { LoadStatus } from './types'

interface CustomerProfileState {
  customer: CustomerDetail | null
  status: LoadStatus
  error: string | null
  notFound: boolean
  /** True while already-displayed data is being refreshed in the background. */
  refreshing: boolean
  /** Tasks with a status change in flight. */
  pendingTaskIds: number[]
}

// Guards against a slow response for one customer landing after the banker opened another.
let latestLoad = 0

export const useCustomerProfileStore = defineStore('customerProfile', {
  state: (): CustomerProfileState => ({
    customer: null,
    status: 'idle',
    error: null,
    notFound: false,
    refreshing: false,
    pendingTaskIds: [],
  }),

  actions: {
    /**
     * Loads a customer profile. If that customer is already in the store (for example when
     * returning from the account wizard) it stays on screen while fresh data is fetched.
     */
    async load(id: number): Promise<void> {
      const load = ++latestLoad
      const hasCached = this.customer?.id === id

      if (!hasCached) {
        this.customer = null
        this.status = 'loading'
      }
      this.refreshing = hasCached
      this.error = null
      this.notFound = false

      try {
        const customer = await customersApi.get(id)
        if (load !== latestLoad) return
        this.customer = customer
        this.status = 'ready'
      } catch (error) {
        if (load !== latestLoad) return
        if (!hasCached) {
          this.status = 'error'
          this.error = getErrorMessage(error)
          this.notFound = error instanceof ApiError && error.isNotFound
        }
      } finally {
        if (load === latestLoad) this.refreshing = false
      }
    },

    async logInteraction(request: LogInteractionRequest): Promise<Interaction> {
      const customerId = this.requireCustomerId()
      const interaction = await customersApi.logInteraction(customerId, request)

      if (this.customer?.id === customerId) {
        this.customer.interactions = sortInteractions([interaction, ...this.customer.interactions])
      }
      return interaction
    },

    async addTask(request: CreateFollowUpTaskRequest): Promise<FollowUpTask> {
      const customerId = this.requireCustomerId()
      const task = await customersApi.addTask(customerId, request)

      if (this.customer?.id === customerId) {
        this.customer.tasks = sortTasks([...this.customer.tasks, task])
      }
      return task
    },

    async setTaskStatus(taskId: number, status: TaskStatus): Promise<void> {
      if (this.pendingTaskIds.includes(taskId)) return
      this.pendingTaskIds.push(taskId)

      try {
        const updated = await tasksApi.updateStatus(taskId, status)
        if (this.customer?.id === updated.customerId) {
          this.customer.tasks = sortTasks(
            this.customer.tasks.map((task) => (task.id === updated.id ? updated : task)),
          )
        }
      } finally {
        this.pendingTaskIds = this.pendingTaskIds.filter((id) => id !== taskId)
      }
    },

    /**
     * Folds the result of an account opening into the loaded profile: the new account, the
     * timeline entry and (for transfers) the debited account's new balance. This is what makes
     * the profile reflect the opening without a page reload.
     */
    applyOpenedAccount(customerId: number, response: OpenAccountResponse): void {
      if (this.customer?.id !== customerId) return

      const { account, interaction, fundingAccount } = response

      this.customer.accounts = sortAccounts([
        account,
        ...this.customer.accounts
          .filter((existing) => existing.id !== account.id)
          .map((existing) => (existing.id === fundingAccount?.id ? fundingAccount : existing)),
      ])

      this.customer.interactions = sortInteractions([
        interaction,
        ...this.customer.interactions.filter((existing) => existing.id !== interaction.id),
      ])
    },

    requireCustomerId(): number {
      if (!this.customer) throw new Error('No customer is loaded.')
      return this.customer.id
    },

    /** Clears everything, discarding any response still in flight. */
    clear(): void {
      latestLoad++
      this.$reset()
    },
  },
})
