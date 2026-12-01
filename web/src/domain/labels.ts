import type {
  AccountStatus,
  AccountType,
  FundingSource,
  IdType,
  InteractionType,
  OwnerRelationship,
  Ownership,
  Segment,
} from '@/api/types'

/** Human-readable labels for the API's enum values, plus the icon/severity that goes with them. */

export type TagSeverity = 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast'

export const SEGMENT_LABELS: Record<Segment, string> = {
  Retail: 'Retail',
  SmallBusiness: 'Small Business',
}

export const SEGMENT_SEVERITY: Record<Segment, TagSeverity> = {
  Retail: 'info',
  SmallBusiness: 'warn',
}

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  Checking: 'Checking',
  Savings: 'Savings',
  CD: 'CD',
}

export const ACCOUNT_STATUS_SEVERITY: Record<AccountStatus, TagSeverity> = {
  Active: 'success',
  Dormant: 'warn',
  Closed: 'secondary',
}

export const OWNERSHIP_LABELS: Record<Ownership, string> = {
  Individual: 'Individual',
  Joint: 'Joint',
}

export const INTERACTION_TYPE_LABELS: Record<InteractionType, string> = {
  BranchVisit: 'Branch Visit',
  PhoneCall: 'Phone Call',
  Email: 'Email',
  Note: 'Note',
}

export const INTERACTION_TYPE_ICONS: Record<InteractionType, string> = {
  BranchVisit: 'pi pi-building',
  PhoneCall: 'pi pi-phone',
  Email: 'pi pi-envelope',
  Note: 'pi pi-file-edit',
}

export const ID_TYPE_LABELS: Record<IdType, string> = {
  DriversLicense: 'Driver’s license',
  StateId: 'State ID card',
  Passport: 'Passport',
  MilitaryId: 'Military ID',
}

export const OWNER_RELATIONSHIP_LABELS: Record<OwnerRelationship, string> = {
  Spouse: 'Spouse',
  DomesticPartner: 'Domestic partner',
  Parent: 'Parent',
  Child: 'Child',
  Sibling: 'Sibling',
  BusinessPartner: 'Business partner',
  Other: 'Other',
}

export const FUNDING_SOURCE_LABELS: Record<FundingSource, string> = {
  Cash: 'Cash',
  Transfer: 'Transfer from existing account',
}

export interface SelectOption<T> {
  label: string
  value: T
}

export function toOptions<T extends string>(labels: Record<T, string>): SelectOption<T>[] {
  return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }))
}

/** "Savings", or "12-month CD" when there is a term. */
export function describeAccountType(type: AccountType, termMonths: number | null): string {
  return type === 'CD' && termMonths ? `${termMonths}-month CD` : ACCOUNT_TYPE_LABELS[type]
}
