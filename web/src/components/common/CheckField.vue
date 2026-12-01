<script setup lang="ts">
import Checkbox from 'primevue/checkbox'
import { computed } from 'vue'

/** A checkbox with its label, optional description and error message, wired for accessibility. */
const props = withDefaults(
  defineProps<{
    inputId: string
    label: string
    description?: string
    error?: string
  }>(),
  { description: undefined, error: undefined },
)

// `undefined` is accepted because VeeValidate field refs are typed as possibly undefined.
const model = defineModel<boolean | undefined>({ required: true })

const errorId = computed(() => `${props.inputId}-error`)
const descriptionId = computed(() => `${props.inputId}-description`)

const describedBy = computed(() => {
  const ids = [
    props.description ? descriptionId.value : null,
    props.error ? errorId.value : null,
  ].filter(Boolean)
  return ids.length > 0 ? ids.join(' ') : undefined
})
</script>

<template>
  <div
    class="check-field"
    :class="{ 'check-field--checked': model, 'check-field--invalid': !!error }"
  >
    <Checkbox
      v-model="model"
      binary
      :input-id="inputId"
      :invalid="!!error"
      :pt="{ input: { 'aria-describedby': describedBy } }"
    />
    <div class="check-field__text">
      <label :for="inputId" class="check-field__label">{{ label }}</label>
      <p v-if="description" :id="descriptionId" class="check-field__description">
        {{ description }}
      </p>
      <p v-if="error" :id="errorId" class="field__error">
        <i class="pi pi-exclamation-circle" aria-hidden="true" />
        <span>{{ error }}</span>
      </p>
    </div>
  </div>
</template>

<style scoped>
.check-field {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 0.875rem 1rem;
  background: var(--bd-surface);
  border: 1px solid var(--bd-border);
  border-radius: var(--bd-radius-sm);
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;
}

.check-field--checked {
  background: var(--bd-primary-tint);
  border-color: var(--p-primary-200, #bcd5ea);
}

.check-field--invalid {
  border-color: var(--bd-danger-border);
}

.check-field__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
}

.check-field__label {
  font-weight: 600;
  line-height: 1.35;
  cursor: pointer;
}

.check-field__description {
  color: var(--bd-text-muted);
  font-size: var(--bd-text-sm);
}
</style>
