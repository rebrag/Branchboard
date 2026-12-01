import { z } from 'zod'

import {
  ACCOUNT_TYPES,
  FUNDING_SOURCES,
  ID_TYPES,
  OWNER_RELATIONSHIPS,
  OWNERSHIPS,
  type AccountType,
  type FundingSource,
  type IdType,
  type OpenAccountRequest,
  type OwnerRelationship,
  type Ownership,
} from '@/api/types'
import {
  isCdTerm,
  MAX_NICKNAME_LENGTH,
  MAX_OPENING_DEPOSIT,
  minimumDeposit,
  PRODUCTS,
} from '@/domain/products'
import { formatCurrency } from '@/utils/format'

/**
 * Validation for the account-opening wizard.
 *
 * Each step has one Zod schema. The same schemas drive three things:
 *   1. field-level errors inside each step's form (through VeeValidate),
 *   2. the wizard store's step gating and progress indicator (through `validateStep`),
 *   3. the mock API's server-side check (through `validateAll`).
 *
 * Everything in this file is a pure function, which is what makes it unit-testable.
 */

// --- Steps ---------------------------------------------------------------------------------

export const DATA_STEPS = ['product', 'identity', 'ownership', 'disclosures', 'funding'] as const
export type DataStepId = (typeof DATA_STEPS)[number]

export const WIZARD_STEPS = [...DATA_STEPS, 'review'] as const
export type WizardStepId = (typeof WIZARD_STEPS)[number]

export const STEP_LABELS: Record<WizardStepId, string> = {
  product: 'Product',
  identity: 'Identity check',
  ownership: 'Ownership',
  disclosures: 'Disclosures',
  funding: 'Funding',
  review: 'Review & submit',
}

// --- Form state ----------------------------------------------------------------------------
// Nullable where the banker has to make an explicit choice; nothing is pre-selected for them.

export interface ProductStepData {
  productType: AccountType | null
  termMonths: number | null
  nickname: string
}

export interface IdentityStepData {
  governmentIdVerified: boolean
  addressVerified: boolean
  ofacCheckPassed: boolean
  idType: IdType | null
  idLast4: string
}

export interface OwnershipStepData {
  ownership: Ownership | null
  jointOwnerName: string
  jointOwnerRelationship: OwnerRelationship | null
}

export interface DisclosuresStepData {
  accountAgreement: boolean
  feeSchedule: boolean
  privacyNotice: boolean
}

export interface FundingStepData {
  openingDeposit: number | null
  fundingSource: FundingSource
  fundingAccountId: number | null
}

export interface WizardData {
  product: ProductStepData
  identity: IdentityStepData
  ownership: OwnershipStepData
  disclosures: DisclosuresStepData
  funding: FundingStepData
}

/** A customer account the opening deposit could be transferred from. */
export interface FundingAccountOption {
  id: number
  nickname: string
  maskedNumber: string
  type: AccountType
  balance: number
}

/** Facts outside the form that validation depends on. */
export interface WizardContext {
  fundingAccounts: FundingAccountOption[]
}

export function createEmptyWizardData(): WizardData {
  return {
    product: { productType: null, termMonths: null, nickname: '' },
    identity: {
      governmentIdVerified: false,
      addressVerified: false,
      ofacCheckPassed: false,
      idType: null,
      idLast4: '',
    },
    ownership: { ownership: null, jointOwnerName: '', jointOwnerRelationship: null },
    disclosures: { accountAgreement: false, feeSchedule: false, privacyNotice: false },
    funding: { openingDeposit: null, fundingSource: 'Cash', fundingAccountId: null },
  }
}

// --- Schemas -------------------------------------------------------------------------------

function addIssue(ctx: z.RefinementCtx, field: string, message: string): void {
  ctx.addIssue({ code: z.ZodIssueCode.custom, path: [field], message })
}

export const productSchema = z
  .object({
    productType: z.enum(ACCOUNT_TYPES).nullable(),
    termMonths: z.number().nullable(),
    nickname: z
      .string()
      .trim()
      .max(MAX_NICKNAME_LENGTH, `Nickname must be ${MAX_NICKNAME_LENGTH} characters or fewer.`),
  })
  .superRefine((value, ctx) => {
    if (value.productType === null) {
      addIssue(ctx, 'productType', 'Select a product to continue.')
    }
    if (value.productType === 'CD' && !isCdTerm(value.termMonths)) {
      addIssue(ctx, 'termMonths', 'Select a term for the CD.')
    }
  })

export const ID_LAST4_PATTERN = /^[A-Za-z0-9]{4}$/

export const identitySchema = z
  .object({
    governmentIdVerified: z.boolean(),
    addressVerified: z.boolean(),
    ofacCheckPassed: z.boolean(),
    idType: z.enum(ID_TYPES).nullable(),
    idLast4: z.string().trim(),
  })
  .superRefine((value, ctx) => {
    if (!value.governmentIdVerified) {
      addIssue(ctx, 'governmentIdVerified', 'Confirm the government-issued ID was verified.')
    }
    if (!value.addressVerified) {
      addIssue(ctx, 'addressVerified', 'Confirm the customer’s address was verified.')
    }
    if (!value.ofacCheckPassed) {
      addIssue(ctx, 'ofacCheckPassed', 'The OFAC check must pass before an account can be opened.')
    }
    if (value.idType === null) {
      addIssue(ctx, 'idType', 'Select the type of ID presented.')
    }
    if (!ID_LAST4_PATTERN.test(value.idLast4)) {
      addIssue(
        ctx,
        'idLast4',
        'Enter the last 4 characters of the ID number (letters and digits only).',
      )
    }
  })

export const MAX_JOINT_OWNER_NAME_LENGTH = 100

export const ownershipSchema = z
  .object({
    ownership: z.enum(OWNERSHIPS).nullable(),
    jointOwnerName: z.string().trim(),
    jointOwnerRelationship: z.enum(OWNER_RELATIONSHIPS).nullable(),
  })
  .superRefine((value, ctx) => {
    if (value.ownership === null) {
      addIssue(ctx, 'ownership', 'Select who will own the account.')
      return
    }
    if (value.ownership !== 'Joint') return

    if (value.jointOwnerName.length < 2) {
      addIssue(ctx, 'jointOwnerName', 'Enter the joint owner’s full name.')
    } else if (value.jointOwnerName.length > MAX_JOINT_OWNER_NAME_LENGTH) {
      addIssue(
        ctx,
        'jointOwnerName',
        `Joint owner name must be ${MAX_JOINT_OWNER_NAME_LENGTH} characters or fewer.`,
      )
    }
    if (value.jointOwnerRelationship === null) {
      addIssue(
        ctx,
        'jointOwnerRelationship',
        'Select the joint owner’s relationship to the customer.',
      )
    }
  })

export const disclosuresSchema = z
  .object({
    accountAgreement: z.boolean(),
    feeSchedule: z.boolean(),
    privacyNotice: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (!value.accountAgreement) {
      addIssue(ctx, 'accountAgreement', 'The Deposit Account Agreement must be acknowledged.')
    }
    if (!value.feeSchedule) {
      addIssue(ctx, 'feeSchedule', 'The Fee Schedule and rate disclosure must be acknowledged.')
    }
    if (!value.privacyNotice) {
      addIssue(ctx, 'privacyNotice', 'The Privacy Notice must be acknowledged.')
    }
  })

function hasAtMostTwoDecimals(amount: number): boolean {
  return Math.abs(Math.round(amount * 100) - amount * 100) < 1e-6
}

export interface FundingSchemaContext extends WizardContext {
  productType: AccountType | null
}

/**
 * The funding rules depend on the chosen product (its minimum deposit) and on the customer's
 * existing accounts (transfer source and balance), so this schema is built per context.
 */
export function createFundingSchema(context: FundingSchemaContext) {
  return z
    .object({
      openingDeposit: z.number().nullable(),
      fundingSource: z.enum(FUNDING_SOURCES),
      fundingAccountId: z.number().nullable(),
    })
    .superRefine((value, ctx) => {
      const amount = value.openingDeposit
      let amountIsValid = false

      if (amount === null || Number.isNaN(amount)) {
        addIssue(ctx, 'openingDeposit', 'Enter the opening deposit amount.')
      } else if (!hasAtMostTwoDecimals(amount)) {
        addIssue(ctx, 'openingDeposit', 'Opening deposit cannot have more than two decimal places.')
      } else if (amount > MAX_OPENING_DEPOSIT) {
        addIssue(
          ctx,
          'openingDeposit',
          `Opening deposit cannot exceed ${formatCurrency(MAX_OPENING_DEPOSIT)}.`,
        )
      } else if (context.productType && amount < minimumDeposit(context.productType)) {
        addIssue(
          ctx,
          'openingDeposit',
          `Minimum opening deposit for ${PRODUCTS[context.productType].label} is ${formatCurrency(
            minimumDeposit(context.productType),
          )}.`,
        )
      } else if (amount <= 0) {
        addIssue(ctx, 'openingDeposit', 'Opening deposit must be greater than zero.')
      } else {
        amountIsValid = true
      }

      if (value.fundingSource !== 'Transfer') return

      if (value.fundingAccountId === null) {
        addIssue(ctx, 'fundingAccountId', 'Select the account to transfer from.')
        return
      }

      const account = context.fundingAccounts.find((option) => option.id === value.fundingAccountId)
      if (!account) {
        addIssue(
          ctx,
          'fundingAccountId',
          'Select one of the customer’s active checking or savings accounts.',
        )
      } else if (amountIsValid && amount !== null && account.balance < amount) {
        addIssue(
          ctx,
          'fundingAccountId',
          `${account.nickname} has ${formatCurrency(account.balance)} available, which does not cover the opening deposit.`,
        )
      }
    })
}

// --- Step validation -----------------------------------------------------------------------

export interface StepValidation {
  valid: boolean
  /** First message per field, keyed by field name. */
  errors: Record<string, string>
}

function schemaForStep(step: DataStepId, data: WizardData, context: WizardContext): z.ZodTypeAny {
  switch (step) {
    case 'product':
      return productSchema
    case 'identity':
      return identitySchema
    case 'ownership':
      return ownershipSchema
    case 'disclosures':
      return disclosuresSchema
    case 'funding':
      return createFundingSchema({ ...context, productType: data.product.productType })
  }
}

/** Validates one step of the wizard against its schema. */
export function validateStep(
  step: DataStepId,
  data: WizardData,
  context: WizardContext,
): StepValidation {
  const result = schemaForStep(step, data, context).safeParse(data[step])
  if (result.success) {
    return { valid: true, errors: {} }
  }

  const errors: Record<string, string> = {}
  for (const issue of result.error.issues) {
    const field = issue.path.join('.') || 'form'
    errors[field] ??= issue.message
  }
  return { valid: false, errors }
}

export interface WizardValidation {
  valid: boolean
  steps: Record<DataStepId, StepValidation>
  firstInvalidStep: DataStepId | null
}

/** Validates every step. The wizard can only be submitted when this is valid. */
export function validateAll(data: WizardData, context: WizardContext): WizardValidation {
  const steps = Object.fromEntries(
    DATA_STEPS.map((step) => [step, validateStep(step, data, context)]),
  ) as Record<DataStepId, StepValidation>

  const firstInvalidStep = DATA_STEPS.find((step) => !steps[step].valid) ?? null

  return { valid: firstInvalidStep === null, steps, firstInvalidStep }
}

// --- Mapping to and from the API -----------------------------------------------------------

/**
 * Builds the API request from wizard state. Fields that do not apply to the chosen options
 * (a term on a non-CD, joint owner details on an individual account, a transfer account for
 * a cash deposit) are dropped rather than sent stale.
 */
export function toOpenAccountRequest(data: WizardData): OpenAccountRequest {
  const { product, identity, ownership, disclosures, funding } = data

  if (
    product.productType === null ||
    identity.idType === null ||
    ownership.ownership === null ||
    funding.openingDeposit === null
  ) {
    throw new Error('The account application is incomplete.')
  }

  const isCd = product.productType === 'CD'
  const isJoint = ownership.ownership === 'Joint'
  const isTransfer = funding.fundingSource === 'Transfer'
  const nickname = product.nickname.trim()

  return {
    productType: product.productType,
    termMonths: isCd ? product.termMonths : null,
    nickname: nickname.length > 0 ? nickname : null,
    identity: {
      governmentIdVerified: identity.governmentIdVerified,
      addressVerified: identity.addressVerified,
      ofacCheckPassed: identity.ofacCheckPassed,
      idType: identity.idType,
      idLast4: identity.idLast4.trim(),
    },
    ownership: ownership.ownership,
    jointOwnerName: isJoint ? ownership.jointOwnerName.trim() : null,
    jointOwnerRelationship: isJoint ? ownership.jointOwnerRelationship : null,
    disclosures: { ...disclosures },
    openingDeposit: funding.openingDeposit,
    fundingSource: funding.fundingSource,
    fundingAccountId: isTransfer ? funding.fundingAccountId : null,
  }
}

function pick<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  return allowed.includes(value as T) ? (value as T) : null
}

/**
 * The reverse of `toOpenAccountRequest`, tolerant of anything a client might send. The mock
 * API uses it to run an incoming request through the same rules as the wizard.
 */
export function wizardDataFromRequest(request: Partial<OpenAccountRequest>): WizardData {
  const data = createEmptyWizardData()

  data.product.productType = pick(request.productType, ACCOUNT_TYPES)
  data.product.termMonths = typeof request.termMonths === 'number' ? request.termMonths : null
  data.product.nickname = typeof request.nickname === 'string' ? request.nickname : ''

  data.identity.governmentIdVerified = request.identity?.governmentIdVerified === true
  data.identity.addressVerified = request.identity?.addressVerified === true
  data.identity.ofacCheckPassed = request.identity?.ofacCheckPassed === true
  data.identity.idType = pick(request.identity?.idType, ID_TYPES)
  data.identity.idLast4 =
    typeof request.identity?.idLast4 === 'string' ? request.identity.idLast4 : ''

  data.ownership.ownership = pick(request.ownership, OWNERSHIPS)
  data.ownership.jointOwnerName =
    typeof request.jointOwnerName === 'string' ? request.jointOwnerName : ''
  data.ownership.jointOwnerRelationship = pick(request.jointOwnerRelationship, OWNER_RELATIONSHIPS)

  data.disclosures.accountAgreement = request.disclosures?.accountAgreement === true
  data.disclosures.feeSchedule = request.disclosures?.feeSchedule === true
  data.disclosures.privacyNotice = request.disclosures?.privacyNotice === true

  data.funding.openingDeposit =
    typeof request.openingDeposit === 'number' ? request.openingDeposit : null
  data.funding.fundingSource = pick(request.fundingSource, FUNDING_SOURCES) ?? 'Cash'
  data.funding.fundingAccountId =
    typeof request.fundingAccountId === 'number' ? request.fundingAccountId : null

  return data
}

/** The key the API uses for a field in its ValidationProblemDetails `errors` map. */
export function serverFieldName(step: DataStepId, field: string): string {
  return step === 'identity' || step === 'disclosures' ? `${step}.${field}` : field
}

const SERVER_FIELD_STEPS: Record<string, DataStepId> = {
  productType: 'product',
  termMonths: 'product',
  nickname: 'product',
  ownership: 'ownership',
  jointOwnerName: 'ownership',
  jointOwnerRelationship: 'ownership',
  openingDeposit: 'funding',
  fundingSource: 'funding',
  fundingAccountId: 'funding',
}

/** Which wizard step owns a field named in a server validation error. */
export function stepForServerField(field: string): DataStepId | null {
  if (field === 'identity' || field.startsWith('identity.')) return 'identity'
  if (field === 'disclosures' || field.startsWith('disclosures.')) return 'disclosures'
  return SERVER_FIELD_STEPS[field] ?? null
}
