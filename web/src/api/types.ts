/**
 * Wire types for the Branch Desk API. These mirror the C# contracts in
 * api/BranchDesk.Api/Contracts. Dates travel as ISO strings:
 *   - "date only" fields (dueDate, dateOfBirth, …) are `yyyy-MM-dd`
 *   - timestamps (createdAt, openedAt, …) are UTC instants
 */

export const SEGMENTS = ['Retail', 'SmallBusiness'] as const
export type Segment = (typeof SEGMENTS)[number]

export const ACCOUNT_TYPES = ['Checking', 'Savings', 'CD'] as const
export type AccountType = (typeof ACCOUNT_TYPES)[number]

export const ACCOUNT_STATUSES = ['Active', 'Dormant', 'Closed'] as const
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number]

export const OWNERSHIPS = ['Individual', 'Joint'] as const
export type Ownership = (typeof OWNERSHIPS)[number]

export const INTERACTION_TYPES = ['BranchVisit', 'PhoneCall', 'Email', 'Note'] as const
export type InteractionType = (typeof INTERACTION_TYPES)[number]

export const TASK_STATUSES = ['Open', 'Done'] as const
export type TaskStatus = (typeof TASK_STATUSES)[number]

export const ID_TYPES = ['DriversLicense', 'StateId', 'Passport', 'MilitaryId'] as const
export type IdType = (typeof ID_TYPES)[number]

export const OWNER_RELATIONSHIPS = [
  'Spouse',
  'DomesticPartner',
  'Parent',
  'Child',
  'Sibling',
  'BusinessPartner',
  'Other',
] as const
export type OwnerRelationship = (typeof OWNER_RELATIONSHIPS)[number]

export const FUNDING_SOURCES = ['Cash', 'Transfer'] as const
export type FundingSource = (typeof FUNDING_SOURCES)[number]

/** `yyyy-MM-dd` */
export type DateOnlyString = string
/** ISO 8601 UTC instant */
export type IsoDateTimeString = string

export interface PagedResult<T> {
  items: T[]
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
}

export interface CustomerSummary {
  id: number
  firstName: string
  lastName: string
  email: string
  phone: string
  segment: Segment
  customerSince: DateOnlyString
  accountCount: number
  openTaskCount: number
}

export interface Account {
  id: number
  customerId: number
  type: AccountType
  nickname: string
  /** Masked, for example `****4821`. Full account numbers never leave the server. */
  maskedNumber: string
  balance: number
  openedAt: IsoDateTimeString
  status: AccountStatus
  ownership: Ownership
  jointOwnerName: string | null
  termMonths: number | null
}

export interface Interaction {
  id: number
  customerId: number
  type: InteractionType
  summary: string
  createdBy: string
  createdAt: IsoDateTimeString
}

export interface FollowUpTask {
  id: number
  customerId: number
  title: string
  dueDate: DateOnlyString
  status: TaskStatus
  createdAt: IsoDateTimeString
}

export interface CustomerDetail {
  id: number
  firstName: string
  lastName: string
  email: string
  phone: string
  address: string
  dateOfBirth: DateOnlyString
  customerSince: DateOnlyString
  /** Masked, for example `***-**-1234`. */
  maskedSsn: string
  segment: Segment
  accounts: Account[]
  interactions: Interaction[]
  tasks: FollowUpTask[]
}

export interface DashboardTask extends FollowUpTask {
  customerName: string
}

export interface DashboardAccount {
  id: number
  customerId: number
  customerName: string
  type: AccountType
  nickname: string
  maskedNumber: string
  balance: number
  openedAt: IsoDateTimeString
  ownership: Ownership
  termMonths: number | null
}

export interface DashboardCounts {
  customers: number
  openTasks: number
  tasksDueToday: number
  overdueTasks: number
  accountsOpenedLast7Days: number
  totalDeposits: number
}

export interface Dashboard {
  /** The branch's business date. This is what "today" means for due and overdue tasks. */
  businessDate: DateOnlyString
  counts: DashboardCounts
  tasksDueToday: DashboardTask[]
  overdueTasks: DashboardTask[]
  recentAccounts: DashboardAccount[]
}

export interface CustomerSearchParams {
  search?: string
  page?: number
  pageSize?: number
}

export interface LogInteractionRequest {
  type: InteractionType
  summary: string
}

export interface CreateFollowUpTaskRequest {
  title: string
  dueDate: DateOnlyString
}

export interface UpdateFollowUpTaskRequest {
  status: TaskStatus
}

export interface IdentityCheckRequest {
  governmentIdVerified: boolean
  addressVerified: boolean
  ofacCheckPassed: boolean
  idType: IdType
  idLast4: string
}

export interface DisclosureAcknowledgmentsRequest {
  accountAgreement: boolean
  feeSchedule: boolean
  privacyNotice: boolean
}

export interface OpenAccountRequest {
  productType: AccountType
  termMonths: number | null
  nickname: string | null
  identity: IdentityCheckRequest
  ownership: Ownership
  jointOwnerName: string | null
  jointOwnerRelationship: OwnerRelationship | null
  disclosures: DisclosureAcknowledgmentsRequest
  openingDeposit: number
  fundingSource: FundingSource
  fundingAccountId: number | null
}

export interface OpenAccountResponse {
  account: Account
  interaction: Interaction
  /** The debited account when the deposit was a transfer; otherwise null. */
  fundingAccount: Account | null
}

export interface DemoResetResponse {
  resetAt: IsoDateTimeString
  customers: number
  accounts: number
  interactions: number
  tasks: number
}

/** RFC 9457 problem details, plus the `errors` map ASP.NET Core adds for validation failures. */
export interface ProblemDetails {
  type?: string
  title?: string
  status?: number
  detail?: string
  instance?: string
  traceId?: string
  errors?: Record<string, string[]>
}
