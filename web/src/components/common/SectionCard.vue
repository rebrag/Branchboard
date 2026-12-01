<script setup lang="ts">
import { useId } from 'vue'

withDefaults(
  defineProps<{
    title: string
    /** Optional count shown as a pill beside the title. */
    count?: number
    /** "danger" marks a section that needs attention, such as overdue work. */
    tone?: 'default' | 'danger'
    /** Removes body padding, for tables and lists that run edge to edge. */
    flush?: boolean
  }>(),
  { count: undefined, tone: 'default', flush: false },
)

const headingId = useId()
</script>

<template>
  <section class="card" :class="`card--${tone}`" :aria-labelledby="headingId">
    <header class="card__header">
      <h2 :id="headingId" class="card__title">
        {{ title }}
        <span v-if="count !== undefined" class="card__count" :aria-label="`${count} items`">
          {{ count }}
        </span>
      </h2>
      <div v-if="$slots.actions" class="card__actions">
        <slot name="actions" />
      </div>
    </header>
    <div class="card__body" :class="{ 'card__body--flush': flush }">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.card {
  min-width: 0;
  background: var(--bd-surface);
  border: 1px solid var(--bd-border);
  border-radius: var(--bd-radius);
  box-shadow: var(--bd-shadow-sm);
}

.card--danger {
  border-color: var(--bd-danger-border);
  box-shadow:
    inset 0 3px 0 var(--bd-danger),
    var(--bd-shadow-sm);
}

.card__header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 1rem;
  min-height: 3.5rem;
  padding: 0.75rem 1.25rem;
  border-bottom: 1px solid var(--bd-border);
}

.card__title {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: var(--bd-text-base);
}

.card--danger .card__title {
  color: var(--bd-danger);
}

.card__count {
  display: inline-grid;
  place-items: center;
  min-width: 1.5rem;
  height: 1.5rem;
  padding: 0 0.4375rem;
  background: var(--bd-primary-tint-strong);
  border-radius: 999px;
  color: var(--bd-primary);
  font-size: var(--bd-text-xs);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.card--danger .card__count {
  background: var(--bd-danger-tint);
  color: var(--bd-danger);
}

.card__actions {
  display: flex;
  gap: 0.5rem;
}

.card__body {
  padding: 1.25rem;
}

.card__body--flush {
  padding: 0;
}
</style>
