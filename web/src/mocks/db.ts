import type {
  Account,
  AccountStatus,
  AccountType,
  CustomerDetail,
  CustomerSummary,
  Dashboard,
  DemoResetResponse,
  FollowUpTask,
  Interaction,
  InteractionType,
  OpenAccountRequest,
  OpenAccountResponse,
  Ownership,
  PagedResult,
  Segment,
  TaskStatus,
} from '@/api/types'
import { INTERACTION_TYPES, TASK_STATUSES } from '@/api/types'
import { appConfig } from '@/config'
import { canFundTransfers, defaultNickname } from '@/domain/products'
import { sortAccounts, sortInteractions, sortTasks } from '@/domain/sorting'
import { addDays, isDateOnly, parseDateOnly, todayDateOnly } from '@/utils/dates'
import { formatCurrency } from '@/utils/format'
import {
  DATA_STEPS,
  serverFieldName,
  toOpenAccountRequest,
  validateAll,
  wizardDataFromRequest,
} from '@/validation/accountWizard'

import seedJson from './seed.json'

/**
 * An in-memory stand-in for the Branch Desk API, used when VITE_USE_MOCKS=true.
 *
 * It loads the same seed file the real API embeds, assigns ids in the same order, and applies
 * the same rules, so the demo behaves the same with or without the backend. State lives in
 * memory only: reloading the page starts again from the seed data.
 */

// --- Seed file shape -----------------------------------------------------------------------

interface SeedAccount {
  type: AccountType
  nickname: string
  last4: string
  balance: number
  openedDaysAgo: number
  status: AccountStatus
  ownership: Ownership
  jointOwnerName?: string
  termMonths?: number
}

interface SeedInteraction {
  type: InteractionType
  summary: string
  createdBy: string
  daysAgo: number
  hour: number
  minute?: number
}

interface SeedTask {
  title: string
  dueInDays: number
  status: TaskStatus
  createdDaysAgo: number
}

interface SeedCustomer {
  firstName: string
  lastName: string
  email: string
  phone: string
  address: string
  dateOfBirth: string
  customerSince: string
  maskedSsn: string
  segment: Segment
  accounts: SeedAccount[]
  interactions: SeedInteraction[]
  tasks: SeedTask[]
}

const seed = seedJson as unknown as { customers: SeedCustomer[] }

// --- Errors --------------------------------------------------------------------------------

/** Thrown by the mock database and turned into a ProblemDetails response by the handlers. */
export class MockProblem extends Error {
  readonly status: number
  readonly title: string
  readonly detail: string | undefined
  readonly errors: Record<string, string[]> | undefined

  constructor(status: number, title: string, detail?: string, errors?: Record<string, string[]>) {
    super(title)
    this.name = 'MockProblem'
    this.status = status
    this.title = title
    this.detail = detail
    this.errors = errors
  }

  static notFound(what: string, id: number): MockProblem {
    return new MockProblem(
      404,
      `${what} not found`,
      `No ${what.toLowerCase()} exists with id ${id}.`,
    )
  }

  static validation(errors: Record<string, string[]>, detail?: string): MockProblem {
    return new MockProblem(400, 'One or more validation errors occurred.', detail, errors)
  }
}

// --- Database ------------------------------------------------------------------------------

type CustomerRecord = Omit<CustomerDetail, 'accounts' | 'interactions' | 'tasks'>

function atUtc(today: string, dayOffset: number, hour: number, minute: number): string {
  const date = parseDateOnly(today)
  return new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate() + dayOffset, hour, minute),
  ).toISOString()
}

function digitsOnly(value: string): string {
  return value.replace(/\D/g, '')
}

function fullName(customer: CustomerRecord): string {
  return `${customer.firstName} ${customer.lastName}`
}

export class MockDatabase {
  private customers: CustomerRecord[] = []
  private accounts: Account[] = []
  private interactions: Interaction[] = []
  private tasks: FollowUpTask[] = []
  private readonly now: () => Date

  constructor(now: () => Date = () => new Date()) {
    this.now = now
    this.reset()
  }

  /** The mock's business date is simply the device's calendar date. */
  private today(): string {
    return todayDateOnly(this.now())
  }

  private nextId(records: { id: number }[]): number {
    return records.reduce((max, record) => Math.max(max, record.id), 0) + 1
  }

  reset(): DemoResetResponse {
    const today = this.today()
    this.customers = []
    this.accounts = []
    this.interactions = []
    this.tasks = []

    seed.customers.forEach((seedCustomer, index) => {
      const customerId = index + 1
      const { accounts, interactions, tasks, ...customer } = seedCustomer
      this.customers.push({ id: customerId, ...customer })

      for (const account of accounts) {
        this.accounts.push({
          id: this.accounts.length + 1,
          customerId,
          type: account.type,
          nickname: account.nickname,
          maskedNumber: `****${account.last4}`,
          balance: account.balance,
          openedAt: atUtc(today, -account.openedDaysAgo, 15, 0),
          status: account.status,
          ownership: account.ownership,
          jointOwnerName: account.jointOwnerName ?? null,
          termMonths: account.termMonths ?? null,
        })
      }

      for (const interaction of interactions) {
        this.interactions.push({
          id: this.interactions.length + 1,
          customerId,
          type: interaction.type,
          summary: interaction.summary,
          createdBy: interaction.createdBy,
          createdAt: atUtc(today, -interaction.daysAgo, interaction.hour, interaction.minute ?? 0),
        })
      }

      for (const task of tasks) {
        this.tasks.push({
          id: this.tasks.length + 1,
          customerId,
          title: task.title,
          dueDate: addDays(today, task.dueInDays),
          status: task.status,
          createdAt: atUtc(today, -task.createdDaysAgo, 14, 0),
        })
      }
    })

    return {
      resetAt: this.now().toISOString(),
      customers: this.customers.length,
      accounts: this.accounts.length,
      interactions: this.interactions.length,
      tasks: this.tasks.length,
    }
  }

  private requireCustomer(id: number): CustomerRecord {
    const customer = this.customers.find((candidate) => candidate.id === id)
    if (!customer) throw MockProblem.notFound('Customer', id)
    return customer
  }

  searchCustomers(search: string, page: number, pageSize: number): PagedResult<CustomerSummary> {
    const errors: Record<string, string[]> = {}
    if (!Number.isInteger(page) || page < 1) errors.page = ['Page must be 1 or greater.']
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) {
      errors.pageSize = ['Page size must be between 1 and 50.']
    }
    if (Object.keys(errors).length > 0) throw MockProblem.validation(errors)

    const term = search.trim().toLowerCase()
    const digits = digitsOnly(term)
    const looksLikePhone = digits.length >= 3 && /^[\d\s()+.-]+$/.test(term)

    const matches = this.customers
      .filter((customer) => {
        if (term.length === 0) return true
        return (
          `${customer.firstName} ${customer.lastName}`.toLowerCase().includes(term) ||
          `${customer.lastName}, ${customer.firstName}`.toLowerCase().includes(term) ||
          customer.email.toLowerCase().includes(term) ||
          customer.phone.toLowerCase().includes(term) ||
          (looksLikePhone && digitsOnly(customer.phone).includes(digits))
        )
      })
      .sort(
        (a, b) =>
          a.lastName.localeCompare(b.lastName) ||
          a.firstName.localeCompare(b.firstName) ||
          a.id - b.id,
      )

    const items = matches
      .slice((page - 1) * pageSize, page * pageSize)
      .map((customer): CustomerSummary => ({
        id: customer.id,
        firstName: customer.firstName,
        lastName: customer.lastName,
        email: customer.email,
        phone: customer.phone,
        segment: customer.segment,
        customerSince: customer.customerSince,
        accountCount: this.accounts.filter(
          (account) => account.customerId === customer.id && account.status !== 'Closed',
        ).length,
        openTaskCount: this.tasks.filter(
          (task) => task.customerId === customer.id && task.status === 'Open',
        ).length,
      }))

    return {
      items,
      page,
      pageSize,
      totalCount: matches.length,
      totalPages: Math.ceil(matches.length / pageSize),
    }
  }

  getCustomer(id: number): CustomerDetail {
    const customer = this.requireCustomer(id)
    // Copies, never the stored records: callers must not be able to mutate the database.
    const forCustomer = <T extends { customerId: number }>(records: T[]): T[] =>
      records.filter((record) => record.customerId === id).map((record) => ({ ...record }))

    return {
      ...customer,
      accounts: sortAccounts(forCustomer(this.accounts)),
      interactions: sortInteractions(forCustomer(this.interactions)),
      tasks: sortTasks(forCustomer(this.tasks)),
    }
  }

  logInteraction(customerId: number, body: { type?: unknown; summary?: unknown }): Interaction {
    const errors: Record<string, string[]> = {}
    const type = INTERACTION_TYPES.find((candidate) => candidate === body.type)
    const summary = typeof body.summary === 'string' ? body.summary.trim() : ''

    if (!type) errors.type = [`Type must be one of: ${INTERACTION_TYPES.join(', ')}.`]
    if (summary.length < 3) errors.summary = ['Summary must be at least 3 characters.']
    else if (summary.length > 1000) errors.summary = ['Summary must be 1000 characters or fewer.']
    if (!type || Object.keys(errors).length > 0) throw MockProblem.validation(errors)

    this.requireCustomer(customerId)

    const interaction: Interaction = {
      id: this.nextId(this.interactions),
      customerId,
      type,
      summary,
      createdBy: appConfig.banker.name,
      createdAt: this.now().toISOString(),
    }
    this.interactions.push(interaction)
    return { ...interaction }
  }

  addTask(customerId: number, body: { title?: unknown; dueDate?: unknown }): FollowUpTask {
    const errors: Record<string, string[]> = {}
    const title = typeof body.title === 'string' ? body.title.trim() : ''
    const dueDate = typeof body.dueDate === 'string' ? body.dueDate.trim() : ''
    const today = this.today()

    if (title.length < 3) errors.title = ['Title must be at least 3 characters.']
    else if (title.length > 200) errors.title = ['Title must be 200 characters or fewer.']

    if (dueDate.length === 0) errors.dueDate = ['Due date is required.']
    else if (!isDateOnly(dueDate))
      errors.dueDate = ['Due date must be a valid date in yyyy-MM-dd format.']
    else if (dueDate < addDays(today, -1)) errors.dueDate = ['Due date cannot be in the past.']

    if (Object.keys(errors).length > 0) throw MockProblem.validation(errors)

    this.requireCustomer(customerId)

    const task: FollowUpTask = {
      id: this.nextId(this.tasks),
      customerId,
      title,
      dueDate,
      status: 'Open',
      createdAt: this.now().toISOString(),
    }
    this.tasks.push(task)
    return { ...task }
  }

  updateTask(taskId: number, body: { status?: unknown }): FollowUpTask {
    const status = TASK_STATUSES.find((candidate) => candidate === body.status)
    if (!status) {
      throw MockProblem.validation({
        status: [`Status must be one of: ${TASK_STATUSES.join(', ')}.`],
      })
    }

    const task = this.tasks.find((candidate) => candidate.id === taskId)
    if (!task) throw MockProblem.notFound('Follow-up task', taskId)

    task.status = status
    return { ...task }
  }

  openAccount(customerId: number, body: Partial<OpenAccountRequest>): OpenAccountResponse {
    this.requireCustomer(customerId)

    // Run the request through the same Zod rules the wizard uses.
    const data = wizardDataFromRequest(body)
    const fundingAccounts = this.accounts
      .filter((account) => account.customerId === customerId && canFundTransfers(account))
      .map(({ id, nickname, maskedNumber, type, balance }) => ({
        id,
        nickname,
        maskedNumber,
        type,
        balance,
      }))

    const validation = validateAll(data, { fundingAccounts })
    if (!validation.valid) {
      const errors: Record<string, string[]> = {}
      for (const step of DATA_STEPS) {
        for (const [field, message] of Object.entries(validation.steps[step].errors)) {
          errors[serverFieldName(step, field)] = [message]
        }
      }
      throw MockProblem.validation(
        errors,
        'The account could not be opened. Correct the highlighted fields and submit again.',
      )
    }

    const request = toOpenAccountRequest(data)
    const now = this.now().toISOString()

    const fundingAccount =
      request.fundingSource === 'Transfer'
        ? (this.accounts.find((account) => account.id === request.fundingAccountId) ?? null)
        : null
    if (fundingAccount) {
      fundingAccount.balance =
        Math.round((fundingAccount.balance - request.openingDeposit) * 100) / 100
    }

    const account: Account = {
      id: this.nextId(this.accounts),
      customerId,
      type: request.productType,
      nickname: request.nickname ?? defaultNickname(request.productType, request.termMonths),
      maskedNumber: `****${String(Math.floor(Math.random() * 10_000)).padStart(4, '0')}`,
      balance: request.openingDeposit,
      openedAt: now,
      status: 'Active',
      ownership: request.ownership,
      jointOwnerName: request.jointOwnerName,
      termMonths: request.termMonths,
    }
    this.accounts.push(account)

    const funding = fundingAccount ? `transfer from ${fundingAccount.nickname}` : 'cash'
    const term = request.termMonths ? ` Term: ${request.termMonths} months.` : ''
    const interaction: Interaction = {
      id: this.nextId(this.interactions),
      customerId,
      type: 'BranchVisit',
      summary: `Opened new ${request.productType} account via Branch Desk. Opening deposit ${formatCurrency(
        request.openingDeposit,
      )} (${funding}).${term}`,
      createdBy: appConfig.banker.name,
      createdAt: now,
    }
    this.interactions.push(interaction)

    return {
      account: { ...account },
      interaction: { ...interaction },
      fundingAccount: fundingAccount ? { ...fundingAccount } : null,
    }
  }

  getDashboard(): Dashboard {
    const today = this.today()
    const recentSince = new Date(this.now().getTime() - 7 * 86_400_000).toISOString()
    const customerName = (customerId: number) => fullName(this.requireCustomer(customerId))

    const openTasks = this.tasks.filter((task) => task.status === 'Open')
    const withCustomer = (task: FollowUpTask) => ({
      ...task,
      customerName: customerName(task.customerId),
    })

    const tasksDueToday = openTasks
      .filter((task) => task.dueDate === today)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id)
      .map(withCustomer)

    const overdueTasks = openTasks
      .filter((task) => task.dueDate < today)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.id - b.id)
      .map(withCustomer)

    const recentAccounts = this.accounts
      .filter((account) => account.openedAt >= recentSince)
      .sort((a, b) => b.openedAt.localeCompare(a.openedAt) || b.id - a.id)
      .map((account) => ({
        id: account.id,
        customerId: account.customerId,
        customerName: customerName(account.customerId),
        type: account.type,
        nickname: account.nickname,
        maskedNumber: account.maskedNumber,
        balance: account.balance,
        openedAt: account.openedAt,
        ownership: account.ownership,
        termMonths: account.termMonths,
      }))

    const totalDeposits = this.accounts
      .filter((account) => account.status !== 'Closed')
      .reduce((sum, account) => sum + account.balance, 0)

    return {
      businessDate: today,
      counts: {
        customers: this.customers.length,
        openTasks: openTasks.length,
        tasksDueToday: tasksDueToday.length,
        overdueTasks: overdueTasks.length,
        accountsOpenedLast7Days: recentAccounts.length,
        totalDeposits: Math.round(totalDeposits * 100) / 100,
      },
      tasksDueToday,
      overdueTasks,
      recentAccounts,
    }
  }
}
