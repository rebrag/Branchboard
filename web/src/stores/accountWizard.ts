import { defineStore } from 'pinia'

import { customersApi } from '@/api/customers'
import { ApiError } from '@/api/http'
import type { OpenAccountResponse } from '@/api/types'
import { canFundTransfers } from '@/domain/products'
import { getErrorMessage } from '@/utils/errors'
import {
  createEmptyWizardData,
  STEP_LABELS,
  stepForServerField,
  toOpenAccountRequest,
  validateAll,
  WIZARD_STEPS,
  type DataStepId,
  type FundingAccountOption,
  type WizardContext,
  type WizardData,
  type WizardStepId,
  type WizardValidation,
} from '@/validation/accountWizard'

import { useCustomerProfileStore } from './customerProfile'

export type SubmitStatus = 'idle' | 'submitting' | 'success' | 'error'

export type StepStatus = 'current' | 'complete' | 'attention' | 'upcoming'

export interface StepState {
  id: WizardStepId
  index: number
  label: string
  status: StepStatus
  /** Whether the banker may jump straight to this step. */
  reachable: boolean
}

interface AccountWizardState {
  customerId: number | null
  currentStepIndex: number
  /** The furthest step reached so far. Steps up to here can be revisited freely. */
  furthestStepIndex: number
  /** Set when a step was opened from an "Edit" link on the review step. */
  returnToReview: boolean
  data: WizardData
  submitStatus: SubmitStatus
  submitError: string | null
  /** Field errors from the server's own validation, keyed by JSON field path. */
  serverErrors: Record<string, string[]>
  result: OpenAccountResponse | null
}

const REVIEW_INDEX = WIZARD_STEPS.indexOf('review')

/**
 * State for the in-branch account-opening wizard. Every step reads and writes here, so
 * moving Back and Next (or leaving and returning) never loses what the banker entered.
 */
export const useAccountWizardStore = defineStore('accountWizard', {
  state: (): AccountWizardState => ({
    customerId: null,
    currentStepIndex: 0,
    furthestStepIndex: 0,
    returnToReview: false,
    data: createEmptyWizardData(),
    submitStatus: 'idle',
    submitError: null,
    serverErrors: {},
    result: null,
  }),

  getters: {
    currentStep(state): WizardStepId {
      return WIZARD_STEPS[state.currentStepIndex] ?? 'product'
    },

    isFirstStep(state): boolean {
      return state.currentStepIndex === 0
    },

    isReviewStep(state): boolean {
      return state.currentStepIndex === REVIEW_INDEX
    },

    /** The customer's accounts an opening deposit can be transferred from. */
    fundingAccounts(state): FundingAccountOption[] {
      const profile = useCustomerProfileStore()
      if (!profile.customer || profile.customer.id !== state.customerId) return []

      return profile.customer.accounts.filter(canFundTransfers).map((account) => ({
        id: account.id,
        nickname: account.nickname,
        maskedNumber: account.maskedNumber,
        type: account.type,
        balance: account.balance,
      }))
    },

    context(): WizardContext {
      return { fundingAccounts: this.fundingAccounts }
    },

    validation(state): WizardValidation {
      return validateAll(state.data, this.context)
    },

    canSubmit(): boolean {
      return this.validation.valid
    },

    /** One entry per step for the progress indicator. */
    steps(state): StepState[] {
      const validation = this.validation

      return WIZARD_STEPS.map((id, index) => {
        let status: StepStatus
        if (index === state.currentStepIndex) {
          status = 'current'
        } else if (index > state.furthestStepIndex) {
          status = 'upcoming'
        } else if (id !== 'review' && !validation.steps[id].valid) {
          // A step the banker has passed can become invalid later, for example when the
          // product changes and the deposit no longer meets the new minimum.
          status = 'attention'
        } else {
          status = id === 'review' ? 'upcoming' : 'complete'
        }

        return {
          id,
          index,
          label: STEP_LABELS[id],
          status,
          reachable: index <= state.furthestStepIndex,
        }
      })
    },

    /** Server-reported field errors grouped by the step that owns the field. */
    serverErrorsByStep(state): Partial<Record<DataStepId | 'other', string[]>> {
      const grouped: Partial<Record<DataStepId | 'other', string[]>> = {}
      for (const [field, messages] of Object.entries(state.serverErrors)) {
        const key = stepForServerField(field) ?? 'other'
        grouped[key] = [...(grouped[key] ?? []), ...messages]
      }
      return grouped
    },
  },

  actions: {
    /**
     * Begins (or resumes) an application for a customer. An in-progress application for the
     * same customer is kept; a different customer or a finished application starts clean.
     */
    start(customerId: number): void {
      if (this.customerId !== customerId || this.submitStatus === 'success') {
        this.$reset()
        this.customerId = customerId
      }
    },

    /** Saves a step's current field values. Called on every change, valid or not. */
    updateStep<K extends DataStepId>(step: K, values: Partial<WizardData[K]>): void {
      Object.assign(this.data[step], values)
    },

    isStepValid(step: DataStepId): boolean {
      return this.validation.steps[step].valid
    },

    /**
     * Advances if the current step is valid. After an "Edit" from the review step, goes
     * straight back to review instead of walking through the steps in between.
     */
    next(): boolean {
      const step = this.currentStep
      if (step === 'review') return false
      if (!this.isStepValid(step)) return false

      const target = this.returnToReview ? REVIEW_INDEX : this.currentStepIndex + 1
      this.currentStepIndex = Math.min(target, REVIEW_INDEX)
      this.furthestStepIndex = Math.max(this.furthestStepIndex, this.currentStepIndex)
      this.returnToReview = false
      return true
    },

    /** Going back never validates and never discards data. */
    back(): void {
      if (this.currentStepIndex > 0) {
        this.currentStepIndex -= 1
        this.returnToReview = false
      }
    },

    /** Jumps to a step the banker has already reached. */
    goTo(step: WizardStepId): boolean {
      const index = WIZARD_STEPS.indexOf(step)
      if (index < 0 || index > this.furthestStepIndex) return false

      this.returnToReview = this.currentStep === 'review' && step !== 'review'
      this.currentStepIndex = index
      return true
    },

    async submit(): Promise<boolean> {
      if (this.customerId === null || this.submitStatus === 'submitting') return false

      const validation = this.validation
      if (!validation.valid) {
        this.submitStatus = 'error'
        this.submitError =
          'Some steps still need attention before this application can be submitted.'
        return false
      }

      const customerId = this.customerId
      this.submitStatus = 'submitting'
      this.submitError = null
      this.serverErrors = {}

      try {
        const response = await customersApi.openAccount(customerId, toOpenAccountRequest(this.data))
        this.result = response
        this.submitStatus = 'success'
        useCustomerProfileStore().applyOpenedAccount(customerId, response)
        return true
      } catch (error) {
        this.submitStatus = 'error'
        this.submitError = getErrorMessage(error)
        this.serverErrors = error instanceof ApiError ? error.fieldErrors : {}
        return false
      }
    },

    reset(): void {
      this.$reset()
    },
  },
})
