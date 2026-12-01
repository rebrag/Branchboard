import type { FundingAccountOption, WizardContext, WizardData } from '@/validation/accountWizard'

/** Shared fixtures for the wizard's validation and store tests. */

export const checking: FundingAccountOption = {
  id: 1,
  nickname: 'Everyday Checking',
  maskedNumber: '****4418',
  type: 'Checking',
  balance: 1_000,
}

export const savings: FundingAccountOption = {
  id: 2,
  nickname: 'Rainy Day Savings',
  maskedNumber: '****7302',
  type: 'Savings',
  balance: 18_450,
}

export const context: WizardContext = { fundingAccounts: [checking, savings] }

/** A fully valid application: individual Savings account, $500 in cash. */
export function validWizardData(): WizardData {
  return {
    product: { productType: 'Savings', termMonths: null, nickname: 'Emergency Fund' },
    identity: {
      governmentIdVerified: true,
      addressVerified: true,
      ofacCheckPassed: true,
      idType: 'DriversLicense',
      idLast4: '4821',
    },
    ownership: { ownership: 'Individual', jointOwnerName: '', jointOwnerRelationship: null },
    disclosures: { accountAgreement: true, feeSchedule: true, privacyNotice: true },
    funding: { openingDeposit: 500, fundingSource: 'Cash', fundingAccountId: null },
  }
}
