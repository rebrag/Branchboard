/**
 * What every wizard step component exposes to the wizard shell (via `defineExpose`).
 * The shell calls `validate()` before moving forward; a step that returns false keeps the
 * banker where they are, with its field errors showing.
 */
export interface WizardStepHandle {
  validate: () => Promise<boolean>
}
