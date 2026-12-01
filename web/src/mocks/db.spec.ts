import { describe, expect, it } from 'vitest'

import { toOpenAccountRequest } from '@/validation/accountWizard'
import { validWizardData } from '@/test/wizardFixtures'

import { MockDatabase, MockProblem } from './db'

/** A fixed "now" so the relative seed dates are deterministic: local noon, 30 Nov 2026. */
const NOW = new Date(2026, 10, 30, 12, 0, 0)

function createDb() {
  return new MockDatabase(() => NOW)
}

function expectProblem(action: () => unknown): MockProblem {
  try {
    action()
  } catch (error) {
    expect(error).toBeInstanceOf(MockProblem)
    return error as MockProblem
  }
  throw new Error('Expected a MockProblem to be thrown.')
}

describe('mock database: seed data', () => {
  it('loads the 25 seeded customers', () => {
    const page = createDb().searchCustomers('', 1, 50)

    expect(page.totalCount).toBe(25)
    expect(page.items).toHaveLength(25)
  })

  it('only ever exposes a masked SSN', () => {
    const db = createDb()

    for (let id = 1; id <= 25; id++) {
      expect(db.getCustomer(id).maskedSsn).toMatch(/^\*{3}-\*{2}-\d{4}$/)
    }
  })

  it('always has work due today, overdue work and recently opened accounts', () => {
    const dashboard = createDb().getDashboard()

    expect(dashboard.businessDate).toBe('2026-11-30')
    expect(dashboard.tasksDueToday.length).toBeGreaterThan(0)
    expect(dashboard.overdueTasks.length).toBeGreaterThan(0)
    expect(dashboard.recentAccounts.length).toBeGreaterThan(0)
    expect(dashboard.tasksDueToday.every((task) => task.dueDate === '2026-11-30')).toBe(true)
    expect(dashboard.overdueTasks.every((task) => task.dueDate < '2026-11-30')).toBe(true)
    expect(dashboard.counts.customers).toBe(25)
  })
})

describe('mock database: search', () => {
  const db = createDb()

  it.each([
    ['thompson', 'Thompson'],
    ['AVA THO', 'Thompson'],
    ['marcus.rivera@example.com', 'Rivera'],
    ['555-0103', 'Whitfield'],
    ['2075550103', 'Whitfield'],
  ])('finds "%s"', (search, lastName) => {
    const page = db.searchCustomers(search, 1, 10)

    expect(page.items.map((customer) => customer.lastName)).toContain(lastName)
  })

  it('paginates', () => {
    const first = db.searchCustomers('', 1, 10)
    const third = db.searchCustomers('', 3, 10)

    expect(first.items).toHaveLength(10)
    expect(third.items).toHaveLength(5)
    expect(first.totalPages).toBe(3)
  })

  it('rejects an invalid page', () => {
    expect(expectProblem(() => db.searchCustomers('', 0, 10)).status).toBe(400)
  })
})

describe('mock database: account opening', () => {
  it('creates the account and a timeline entry', () => {
    const db = createDb()
    const before = db.getCustomer(1)

    const result = db.openAccount(1, toOpenAccountRequest(validWizardData()))

    expect(result.account).toMatchObject({
      type: 'Savings',
      nickname: 'Emergency Fund',
      balance: 500,
    })
    expect(result.interaction.summary).toBe(
      'Opened new Savings account via Branch Desk. Opening deposit $500.00 (cash).',
    )

    const after = db.getCustomer(1)
    expect(after.accounts).toHaveLength(before.accounts.length + 1)
    expect(after.interactions[0]?.id).toBe(result.interaction.id)
  })

  it('debits the funding account for a transfer', () => {
    const db = createDb()
    const source = db.getCustomer(1).accounts.find((account) => account.type === 'Checking')!
    const data = validWizardData()
    data.funding = { openingDeposit: 250.5, fundingSource: 'Transfer', fundingAccountId: source.id }

    const result = db.openAccount(1, toOpenAccountRequest(data))

    expect(result.fundingAccount?.balance).toBeCloseTo(source.balance - 250.5, 2)
    expect(result.interaction.summary).toContain(`transfer from ${source.nickname}`)
  })

  it('applies the same rules as the wizard and reports them with the API’s field names', () => {
    const db = createDb()
    const data = validWizardData()
    data.funding.openingDeposit = 10
    data.identity.idLast4 = '12'
    const request = { ...toOpenAccountRequest(data) }

    const problem = expectProblem(() => db.openAccount(1, request))

    expect(problem.status).toBe(400)
    expect(Object.keys(problem.errors ?? {}).sort()).toEqual(['identity.idLast4', 'openingDeposit'])
    expect(db.getCustomer(1).accounts).toHaveLength(2)
  })

  it('returns 404 for an unknown customer', () => {
    const problem = expectProblem(() =>
      createDb().openAccount(9999, toOpenAccountRequest(validWizardData())),
    )

    expect(problem.status).toBe(404)
  })
})

describe('mock database: CRM writes and reset', () => {
  it('logs an interaction at the top of the timeline', () => {
    const db = createDb()

    const interaction = db.logInteraction(4, {
      type: 'PhoneCall',
      summary: '  Confirmed appointment.  ',
    })

    expect(interaction).toMatchObject({
      summary: 'Confirmed appointment.',
      createdBy: 'Jordan Lee',
    })
    expect(db.getCustomer(4).interactions[0]?.id).toBe(interaction.id)
  })

  it('adds a follow-up and marks it done', () => {
    const db = createDb()

    const task = db.addTask(9, { title: 'Send welcome packet', dueDate: '2026-12-03' })
    expect(task.status).toBe('Open')

    expect(db.updateTask(task.id, { status: 'Done' }).status).toBe('Done')
  })

  it('rejects a follow-up due in the past', () => {
    const problem = expectProblem(() =>
      createDb().addTask(9, { title: 'Too late', dueDate: '2026-11-01' }),
    )

    expect(problem.errors).toHaveProperty('dueDate')
  })

  it('restores the seed data on reset', () => {
    const db = createDb()
    db.openAccount(1, toOpenAccountRequest(validWizardData()))
    expect(db.getCustomer(1).accounts).toHaveLength(3)

    const summary = db.reset()

    expect(summary.customers).toBe(25)
    expect(db.getCustomer(1).accounts).toHaveLength(2)
  })
})
