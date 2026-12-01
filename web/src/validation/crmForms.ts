import { z } from 'zod'

import { INTERACTION_TYPES, type DateOnlyString } from '@/api/types'
import { isDateOnly } from '@/utils/dates'

/** Schemas for the two CRM dialogs on the customer profile. Limits match the API's validators. */

export const MAX_SUMMARY_LENGTH = 1000
export const MAX_TITLE_LENGTH = 200

export const interactionSchema = z
  .object({
    type: z.enum(INTERACTION_TYPES).nullable(),
    summary: z
      .string()
      .trim()
      .min(3, 'Add a short summary (at least 3 characters).')
      .max(MAX_SUMMARY_LENGTH, `Summary must be ${MAX_SUMMARY_LENGTH} characters or fewer.`),
  })
  .superRefine((value, ctx) => {
    if (value.type === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['type'],
        message: 'Choose the type of interaction.',
      })
    }
  })

export function createFollowUpSchema(today: DateOnlyString) {
  return z.object({
    title: z
      .string()
      .trim()
      .min(3, 'Describe the follow-up (at least 3 characters).')
      .max(MAX_TITLE_LENGTH, `Title must be ${MAX_TITLE_LENGTH} characters or fewer.`),
    dueDate: z.string().superRefine((value, ctx) => {
      if (value.length === 0) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Choose a due date.' })
      } else if (!isDateOnly(value)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Enter a valid date.' })
      } else if (value < today) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Due date cannot be in the past.' })
      }
    }),
  })
}
