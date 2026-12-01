<script setup lang="ts">
import Button from 'primevue/button'

withDefaults(
  defineProps<{
    title?: string
    message: string
    /** Shows a "Try again" button that emits `retry`. */
    retryable?: boolean
  }>(),
  { title: 'We couldn’t load this', retryable: true },
)

defineEmits<{ retry: [] }>()
</script>

<template>
  <div class="error-state" role="alert">
    <span class="error-state__icon" aria-hidden="true"
      ><i class="pi pi-exclamation-triangle"
    /></span>
    <div class="error-state__text">
      <p class="error-state__title">{{ title }}</p>
      <p class="error-state__message">{{ message }}</p>
    </div>
    <div class="error-state__actions">
      <slot name="actions" />
      <Button
        v-if="retryable"
        label="Try again"
        icon="pi pi-refresh"
        severity="secondary"
        outlined
        size="small"
        @click="$emit('retry')"
      />
    </div>
  </div>
</template>

<style scoped>
.error-state {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem 1rem;
  padding: 1rem 1.25rem;
  background: var(--bd-danger-tint);
  border: 1px solid var(--bd-danger-border);
  border-radius: var(--bd-radius);
}

.error-state__icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 2.25rem;
  height: 2.25rem;
  background: #ffffff;
  border-radius: 50%;
  color: var(--bd-danger);
}

.error-state__text {
  flex: 1;
  min-width: 14rem;
}

.error-state__title {
  color: var(--bd-danger);
  font-weight: 650;
}

.error-state__message {
  color: var(--bd-text);
  font-size: var(--bd-text-sm);
}

.error-state__actions {
  display: flex;
  gap: 0.5rem;
}
</style>
