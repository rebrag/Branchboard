import { ApiError } from '@/api/http'

/** A message safe to show a banker, whatever was thrown. */
export function getErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (error instanceof ApiError) return error.message
  return fallback
}
