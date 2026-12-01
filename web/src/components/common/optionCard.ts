/** One choice in an <OptionCards> group. */
export interface OptionCard<V extends string> {
  value: V
  label: string
  description?: string
  /** Short right-aligned detail, for example a minimum deposit. */
  meta?: string
  icon?: string
  disabled?: boolean
}
