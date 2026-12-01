import type { FollowUpTask } from '@/api/types'

/** A follow-up task, optionally carrying the customer's name (as the dashboard's tasks do). */
export type TaskListItem = FollowUpTask & { customerName?: string }
