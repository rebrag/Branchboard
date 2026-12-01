import type { Account, AccountType } from '@/api/types'

/**
 * Product rules for account opening. These mirror api/BranchDesk.Api/Domain/ProductRules.cs.
 * The browser uses them for a responsive wizard; the server enforces them.
 */

export interface ProductDefinition {
  type: AccountType
  label: string
  tagline: string
  minimumDeposit: number
  features: string[]
  icon: string
}

export const PRODUCTS: Record<AccountType, ProductDefinition> = {
  Checking: {
    type: 'Checking',
    label: 'Checking',
    tagline: 'Everyday spending and bill pay',
    minimumDeposit: 25,
    features: ['Debit card included', 'No monthly fee with direct deposit'],
    icon: 'pi pi-credit-card',
  },
  Savings: {
    type: 'Savings',
    label: 'Savings',
    tagline: 'Set money aside and earn interest',
    minimumDeposit: 50,
    features: ['Interest paid monthly', 'Links to checking for overdraft cover'],
    icon: 'pi pi-wallet',
  },
  CD: {
    type: 'CD',
    label: 'Certificate of Deposit',
    tagline: 'Fixed rate for a fixed term',
    minimumDeposit: 500,
    features: ['Rate locked for the full term', 'Early withdrawal penalty applies'],
    icon: 'pi pi-lock',
  },
}

export const PRODUCT_LIST: ProductDefinition[] = [PRODUCTS.Checking, PRODUCTS.Savings, PRODUCTS.CD]

export const CD_TERMS = [6, 12, 24] as const
export type CdTerm = (typeof CD_TERMS)[number]

export const MAX_OPENING_DEPOSIT = 250_000
export const MAX_NICKNAME_LENGTH = 40

export function minimumDeposit(type: AccountType): number {
  return PRODUCTS[type].minimumDeposit
}

export function isCdTerm(value: number | null | undefined): value is CdTerm {
  return (CD_TERMS as readonly number[]).includes(value ?? Number.NaN)
}

/** The nickname the server assigns when the banker leaves it blank. */
export function defaultNickname(type: AccountType, termMonths: number | null): string {
  switch (type) {
    case 'Checking':
      return 'Everyday Checking'
    case 'Savings':
      return 'Statement Savings'
    case 'CD':
      return `${termMonths}-Month CD`
  }
}

/** Accounts an opening deposit can be transferred from: active and liquid (not a CD). */
export function canFundTransfers(account: Pick<Account, 'status' | 'type'>): boolean {
  return account.status === 'Active' && account.type !== 'CD'
}
