<script setup lang="ts">
import { computed } from 'vue'

/**
 * Label, help text and error message for one form control. The control itself goes in the
 * default slot and should bind the slot props so assistive technology gets the full picture:
 *
 *   <FormField v-slot="{ describedBy, invalid }" label="Title" input-id="task-title" :error="errors.title">
 *     <InputText id="task-title" v-model="title" :invalid="invalid" :aria-describedby="describedBy" />
 *   </FormField>
 */
const props = withDefaults(
  defineProps<{
    label: string
    /** The id of the control inside the slot. The label points at it. */
    inputId: string
    error?: string
    help?: string
    optional?: boolean
  }>(),
  { error: undefined, help: undefined, optional: false },
)

const labelId = computed(() => `${props.inputId}-label`)
const helpId = computed(() => `${props.inputId}-help`)
const errorId = computed(() => `${props.inputId}-error`)

const describedBy = computed(() => {
  const ids = [props.help ? helpId.value : null, props.error ? errorId.value : null].filter(Boolean)
  return ids.length > 0 ? ids.join(' ') : undefined
})
</script>

<template>
  <div class="field" :class="{ 'field--invalid': !!error }">
    <label :id="labelId" :for="inputId" class="field__label">
      {{ label }}
      <span v-if="optional" class="field__optional">(optional)</span>
    </label>
    <slot :described-by="describedBy" :invalid="!!error" :label-id="labelId" />
    <p v-if="help" :id="helpId" class="field__help">{{ help }}</p>
    <p v-if="error" :id="errorId" class="field__error">
      <i class="pi pi-exclamation-circle" aria-hidden="true" />
      <span>{{ error }}</span>
    </p>
  </div>
</template>

<style scoped>
.field {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  min-width: 0;
}

.field__label {
  font-size: var(--bd-text-sm);
  font-weight: 600;
}

.field__optional {
  color: var(--bd-text-muted);
  font-weight: 400;
}

.field__help {
  color: var(--bd-text-muted);
  font-size: var(--bd-text-sm);
}
</style>
