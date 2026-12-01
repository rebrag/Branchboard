import type { DisclosuresStepData } from '@/validation/accountWizard'

/**
 * Placeholder disclosure text for the demo. It is deliberately fictional: it is not legal
 * language, and it does not describe any real bank's terms.
 */
export interface Disclosure {
  field: keyof DisclosuresStepData
  title: string
  acknowledgment: string
  paragraphs: string[]
}

export const DISCLOSURES: Disclosure[] = [
  {
    field: 'accountAgreement',
    title: 'Deposit Account Agreement',
    acknowledgment: 'The customer received and accepts the Deposit Account Agreement.',
    paragraphs: [
      'This Deposit Account Agreement is sample text for the Branch Desk demonstration. Harborline Bank is a fictional institution and nothing here creates an account relationship, a legal obligation or an offer of credit.',
      'In a real agreement, this section would explain how the account works: who may make deposits and withdrawals, how and when deposited funds become available, how statements are delivered, and how either party may close the account.',
      'It would also describe the customer’s responsibilities, including keeping contact details current, reviewing statements promptly, and reporting unauthorized activity within the stated time limits.',
      'For joint accounts, each owner would typically be able to act on the full balance without the consent of the other, and each would be responsible for any overdraft regardless of who caused it.',
    ],
  },
  {
    field: 'feeSchedule',
    title: 'Fee Schedule and Rate Disclosure',
    acknowledgment: 'The customer received the Fee Schedule and rate disclosure for this product.',
    paragraphs: [
      'This Fee Schedule is sample text. No fees or interest rates shown anywhere in Branch Desk are real, and none will ever be charged or paid.',
      'A real schedule would list the monthly maintenance fee and how to avoid it, the charges for services such as wire transfers, stop payments and paper statements, and the fee for items returned unpaid.',
      'For interest-bearing accounts it would state the interest rate and annual percentage yield, how interest is calculated and credited, and whether the rate can change after the account is opened.',
      'For certificates of deposit it would state the term, the maturity date, what happens at maturity, and the penalty for withdrawing principal before the term ends.',
    ],
  },
  {
    field: 'privacyNotice',
    title: 'Privacy Notice',
    acknowledgment: 'The customer received the Privacy Notice.',
    paragraphs: [
      'This Privacy Notice is sample text. Branch Desk contains no real personal information: every customer, address, phone number and account in it is invented.',
      'A real notice would explain what personal information the bank collects, such as identification details, account balances and transaction history, and why it collects it.',
      'It would describe when that information is shared, for example with service providers that process transactions, and which kinds of sharing a customer can limit.',
      'It would also explain how the bank protects information, and how a customer can ask questions or change their privacy choices.',
    ],
  },
]
