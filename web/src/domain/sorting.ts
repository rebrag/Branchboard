import type { Account, AccountStatus, FollowUpTask, Interaction } from '@/api/types'

/**
 * The same orderings the API applies to a customer profile, so records added locally
 * (a new account, a logged interaction) land exactly where a refetch would put them.
 */

const ACCOUNT_STATUS_ORDER: Record<AccountStatus, number> = { Active: 0, Dormant: 1, Closed: 2 }

/** Open accounts first, newest first within each status. */
export function sortAccounts<T extends Pick<Account, 'id' | 'status' | 'openedAt'>>(
  accounts: T[],
): T[] {
  return [...accounts].sort(
    (a, b) =>
      ACCOUNT_STATUS_ORDER[a.status] - ACCOUNT_STATUS_ORDER[b.status] ||
      b.openedAt.localeCompare(a.openedAt) ||
      b.id - a.id,
  )
}

/** Newest first. */
export function sortInteractions<T extends Pick<Interaction, 'id' | 'createdAt'>>(
  interactions: T[],
): T[] {
  return [...interactions].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id)
}

/** Open tasks by due date (soonest first), then completed tasks (most recently due first). */
export function sortTasks<T extends Pick<FollowUpTask, 'id' | 'status' | 'dueDate'>>(
  tasks: T[],
): T[] {
  return [...tasks].sort((a, b) => {
    if (a.status !== b.status) return a.status === 'Open' ? -1 : 1
    const byDueDate = a.dueDate.localeCompare(b.dueDate)
    return (a.status === 'Open' ? byDueDate : -byDueDate) || a.id - b.id
  })
}
