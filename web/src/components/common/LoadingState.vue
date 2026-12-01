<script setup lang="ts">
import Skeleton from 'primevue/skeleton'

withDefaults(
  defineProps<{
    /** What is loading, announced to screen readers. */
    label?: string
    rows?: number
  }>(),
  { label: 'Loading', rows: 4 },
)
</script>

<template>
  <div class="loading" role="status" aria-live="polite">
    <span class="sr-only">{{ label }}…</span>
    <div v-for="row in rows" :key="row" class="loading__row" aria-hidden="true">
      <Skeleton shape="circle" size="2.25rem" />
      <div class="loading__lines">
        <Skeleton width="55%" height="0.875rem" />
        <Skeleton width="35%" height="0.75rem" />
      </div>
      <Skeleton width="4.5rem" height="1.25rem" />
    </div>
  </div>
</template>

<style scoped>
.loading {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  padding: 0.25rem 0;
}

.loading__row {
  display: flex;
  align-items: center;
  gap: 0.875rem;
}

.loading__lines {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.5rem;
}
</style>
