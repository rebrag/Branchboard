import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { customersApi } from '@/api/customers'
import { ApiError } from '@/api/http'
import type { Account, CustomerDetail, OpenAccountResponse } from '@/api/types'
import { validWizardData } from '@/test/wizardFixtures'
import { DATA_STEPS, type WizardData } from '@/validation/accountWizard'

import { useAccountWizardStore } from './accountWizard'
import { useCustomerProfileStore } from './customerProfile'

vi.mock('@/api/customers', () => ({
  customersApi: { openAccount: vi.fn() },
}))

const openAccount = vi.mocked(customersApi.openAccount)

const CUSTOMER_ID = 1

function account(overrides: Partial<Account> = {}): Account {
  return {
    id: 1,
    customerId: CUSTOMER_ID,
    type: 'Checking',
    nickname: 'Everyday Checking',
    maskedNumber: '****4418',
    balance: 4_210.55,
    openedAt: '2018-05-31T15:00:00Z',
    status: 'Active',
    ownership: 'Individual',
    jointOwnerName: null,
    termMonths: null,
    ...overrides,
  }
}

function customer(): CustomerDetail {
  return {
    id: CUSTOMER_ID,
    firstName: 'Ava',
    lastName: 'Thompson',
    email: 'ava.thompson@example.com',
    phone: '(207) 555-0101',
    address: '14 Wharf Street, Port Ellery, ME 04107',
    dateOfBirth: '1986-03-14',
    customerSince: '2017-06-02',
    maskedSsn: '***-**-4821',
    segment: 'Retail',
    accounts: [
      account(),
      account({ id: 2, type: 'CD', nickname: '12-Month CD', termMonths: 12, balance: 15_000 }),
      account({ id: 3, type: 'Savings', nickname: 'Old Savings', status: 'Dormant' }),
    ],
    interactions: [],
    tasks: [],
  }
}

function openedResponse(): OpenAccountResponse {
  return {
    account: account({
      id: 51,
      type: 'Savings',
      nickname: 'Emergency Fund',
      balance: 500,
      openedAt: '2026-11-30T16:00:00Z',
    }),
    interaction: {
      id: 90,
      customerId: CUSTOMER_ID,
      type: 'BranchVisit',
      summary: 'Opened new Savings account via Branch Desk. Opening deposit $500.00 (cash).',
      createdBy: 'Jordan Lee',
      createdAt: '2026-11-30T16:00:00Z',
    },
    fundingAccount: null,
  }
}

/** A started wizard with the customer's profile loaded. */
function setup() {
  const profile = useCustomerProfileStore()
  profile.customer = customer()
  profile.status = 'ready'

  const wizard = useAccountWizardStore()
  wizard.start(CUSTOMER_ID)
  return { wizard, profile }
}

function fill(
  wizard: ReturnType<typeof useAccountWizardStore>,
  data: WizardData = validWizardData(),
) {
  for (const step of DATA_STEPS) {
    wizard.updateStep(step, data[step])
  }
}

function advanceToReview(wizard: ReturnType<typeof useAccountWizardStore>) {
  fill(wizard)
  while (!wizard.isReviewStep) {
    expect(wizard.next()).toBe(true)
  }
}

beforeEach(() => {
  setActivePinia(createPinia())
  openAccount.mockReset()
})

describe('account wizard store: navigation', () => {
  it('starts on the product step with a blank application', () => {
    const { wizard } = setup()

    expect(wizard.currentStep).toBe('product')
    expect(wizard.isFirstStep).toBe(true)
    expect(wizard.data.product.productType).toBeNull()
    expect(wizard.canSubmit).toBe(false)
  })

  it('does not advance while the current step is invalid', () => {
    const { wizard } = setup()

    expect(wizard.next()).toBe(false)
    expect(wizard.currentStep).toBe('product')
  })

  it('advances one step at a time once each step is valid', () => {
    const { wizard } = setup()
    fill(wizard)

    const visited = [wizard.currentStep]
    while (wizard.next()) visited.push(wizard.currentStep)

    expect(visited).toEqual([
      'product',
      'identity',
      'ownership',
      'disclosures',
      'funding',
      'review',
    ])
    expect(wizard.isReviewStep).toBe(true)
  })

  it('stops at the first invalid step', () => {
    const { wizard } = setup()
    const data = validWizardData()
    data.ownership.ownership = null
    fill(wizard, data)

    while (wizard.next()) {
      // keep going until a step refuses
    }

    expect(wizard.currentStep).toBe('ownership')
  })

  it('keeps everything entered when going Back and Next again', () => {
    const { wizard } = setup()
    wizard.updateStep('product', { productType: 'CD', termMonths: 24, nickname: 'College CD' })
    wizard.next()
    wizard.updateStep('identity', { idLast4: '12' }) // incomplete, and not yet valid

    wizard.back()
    expect(wizard.currentStep).toBe('product')
    expect(wizard.data.product).toEqual({
      productType: 'CD',
      termMonths: 24,
      nickname: 'College CD',
    })

    wizard.next()
    expect(wizard.currentStep).toBe('identity')
    expect(wizard.data.identity.idLast4).toBe('12')
  })

  it('goes Back without validating the current step', () => {
    const { wizard } = setup()
    wizard.updateStep('product', validWizardData().product)
    wizard.next()

    wizard.back()

    expect(wizard.currentStep).toBe('product')
  })

  it('only allows jumping to steps that were already reached', () => {
    const { wizard } = setup()
    fill(wizard)
    wizard.next()
    wizard.next()

    expect(wizard.goTo('review')).toBe(false)
    expect(wizard.currentStep).toBe('ownership')

    expect(wizard.goTo('product')).toBe(true)
    expect(wizard.currentStep).toBe('product')
    expect(wizard.goTo('ownership')).toBe(true)
  })

  it('returns straight to review after an Edit from the review step', () => {
    const { wizard } = setup()
    advanceToReview(wizard)

    wizard.goTo('identity')
    expect(wizard.returnToReview).toBe(true)

    expect(wizard.next()).toBe(true)
    expect(wizard.currentStep).toBe('review')
    expect(wizard.returnToReview).toBe(false)
  })

  it('reports step status for the progress indicator', () => {
    const { wizard } = setup()
    fill(wizard)
    wizard.next()
    wizard.next()

    expect(wizard.steps.map((step) => step.status)).toEqual([
      'complete',
      'complete',
      'current',
      'upcoming',
      'upcoming',
      'upcoming',
    ])
    expect(wizard.steps.map((step) => step.reachable)).toEqual([
      true,
      true,
      true,
      false,
      false,
      false,
    ])
  })

  it('flags a passed step that later becomes invalid', () => {
    const { wizard } = setup()
    const data = validWizardData()
    data.funding.openingDeposit = 100
    fill(wizard, data)
    while (wizard.next()) {
      // advance to review
    }

    // Switching to a CD raises the minimum deposit above what was entered.
    wizard.goTo('product')
    wizard.updateStep('product', { productType: 'CD', termMonths: 12 })

    expect(wizard.steps.find((step) => step.id === 'funding')?.status).toBe('attention')
    expect(wizard.canSubmit).toBe(false)
  })
})

describe('account wizard store: funding accounts', () => {
  it('offers only active checking and savings accounts as transfer sources', () => {
    const { wizard } = setup()

    expect(wizard.fundingAccounts.map((option) => option.nickname)).toEqual(['Everyday Checking'])
  })

  it('offers nothing when a different customer is loaded', () => {
    const { wizard, profile } = setup()
    profile.customer = { ...customer(), id: 2 }

    expect(wizard.fundingAccounts).toEqual([])
  })

  it('validates a transfer against the source account balance', () => {
    const { wizard } = setup()
    fill(wizard)
    wizard.updateStep('funding', {
      openingDeposit: 5_000,
      fundingSource: 'Transfer',
      fundingAccountId: 1,
    })

    expect(wizard.isStepValid('funding')).toBe(false)

    wizard.updateStep('funding', { openingDeposit: 4_000 })
    expect(wizard.isStepValid('funding')).toBe(true)
  })
})

describe('account wizard store: starting and resetting', () => {
  it('keeps an in-progress application for the same customer', () => {
    const { wizard } = setup()
    wizard.updateStep('product', { productType: 'Checking' })

    wizard.start(CUSTOMER_ID)

    expect(wizard.data.product.productType).toBe('Checking')
  })

  it('starts clean for a different customer', () => {
    const { wizard } = setup()
    wizard.updateStep('product', { productType: 'Checking' })

    wizard.start(2)

    expect(wizard.customerId).toBe(2)
    expect(wizard.data.product.productType).toBeNull()
  })
})

describe('account wizard store: submitting', () => {
  it('refuses to submit an incomplete application', async () => {
    const { wizard } = setup()

    expect(await wizard.submit()).toBe(false)
    expect(openAccount).not.toHaveBeenCalled()
    expect(wizard.submitStatus).toBe('error')
  })

  it('submits the application and stores the result', async () => {
    const { wizard } = setup()
    advanceToReview(wizard)
    openAccount.mockResolvedValue(openedResponse())

    expect(await wizard.submit()).toBe(true)

    expect(openAccount).toHaveBeenCalledWith(
      CUSTOMER_ID,
      expect.objectContaining({
        productType: 'Savings',
        openingDeposit: 500,
        fundingSource: 'Cash',
      }),
    )
    expect(wizard.submitStatus).toBe('success')
    expect(wizard.result?.account.id).toBe(51)
  })

  it('adds the new account and timeline entry to the loaded profile', async () => {
    const { wizard, profile } = setup()
    advanceToReview(wizard)
    openAccount.mockResolvedValue(openedResponse())

    await wizard.submit()

    expect(profile.customer?.accounts.map((existing) => existing.id)).toContain(51)
    expect(profile.customer?.interactions[0]?.id).toBe(90)
  })

  it('updates the funding account balance after a transfer', async () => {
    const { wizard, profile } = setup()
    advanceToReview(wizard)
    openAccount.mockResolvedValue({
      ...openedResponse(),
      fundingAccount: account({ balance: 3_710.55 }),
    })

    await wizard.submit()

    expect(profile.customer?.accounts.find((existing) => existing.id === 1)?.balance).toBe(3_710.55)
  })

  it('keeps the application and surfaces server field errors when the API rejects it', async () => {
    const { wizard } = setup()
    advanceToReview(wizard)
    openAccount.mockRejectedValue(
      new ApiError('The account could not be opened.', 400, {
        status: 400,
        errors: {
          openingDeposit: ['Minimum opening deposit for Savings is $50.00.'],
          'identity.idLast4': ['Enter the last 4 characters of the ID number.'],
        },
      }),
    )

    expect(await wizard.submit()).toBe(false)

    expect(wizard.submitStatus).toBe('error')
    expect(wizard.submitError).toBe('The account could not be opened.')
    expect(wizard.serverErrorsByStep.funding).toEqual([
      'Minimum opening deposit for Savings is $50.00.',
    ])
    expect(wizard.serverErrorsByStep.identity).toHaveLength(1)
    expect(wizard.data.product.productType).toBe('Savings')
    expect(wizard.currentStep).toBe('review')
  })

  it('starts a fresh application after a successful one', async () => {
    const { wizard } = setup()
    advanceToReview(wizard)
    openAccount.mockResolvedValue(openedResponse())
    await wizard.submit()

    wizard.start(CUSTOMER_ID)

    expect(wizard.submitStatus).toBe('idle')
    expect(wizard.result).toBeNull()
    expect(wizard.currentStep).toBe('product')
    expect(wizard.data.product.productType).toBeNull()
  })
})
