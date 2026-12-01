<script setup lang="ts">
withDefaults(
  defineProps<{
    label: string
    value: string
    icon: string
    hint?: string
    tone?: 'default' | 'danger' | 'success'
  }>(),
  { hint: undefined, tone: 'default' },
)
</script>

<template>
  <div class="stat" :class="`stat--${tone}`">
    <span class="stat__icon" aria-hidden="true"><i :class="icon" /></span>
    <dl class="stat__text">
      <dt class="stat__label">{{ label }}</dt>
      <dd class="stat__value">{{ value }}</dd>
      <dd v-if="hint" class="stat__hint">{{ hint }}</dd>
    </dl>
  </div>
</template>

<style scoped>
.stat {
  display: flex;
  align-items: flex-start;
  gap: 0.875rem;
  padding: 1.125rem 1.25rem;
  background: var(--bd-surface);
  border: 1px solid var(--bd-border);
  border-radius: var(--bd-radius);
  box-shadow: var(--bd-shadow-sm);
}

.stat__icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 2.5rem;
  height: 2.5rem;
  background: var(--bd-primary-tint);
  border-radius: var(--bd-radius-sm);
  color: var(--bd-primary);
}

.stat--danger .stat__icon {
  background: var(--bd-danger-tint);
  color: var(--bd-danger);
}

.stat--success .stat__icon {
  background: var(--bd-success-tint);
  color: var(--bd-success);
}

.stat__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.stat__label {
  color: var(--bd-text-muted);
  font-size: var(--bd-text-sm);
  font-weight: 550;
}

.stat__value {
  font-size: var(--bd-text-xl);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
  line-height: 1.25;
}

.stat--danger .stat__value {
  color: var(--bd-danger);
}

.stat__hint {
  color: var(--bd-text-muted);
  font-size: var(--bd-text-xs);
}
</style>
