<script setup lang="ts">
withDefaults(
  defineProps<{
    title: string
    message?: string
    icon?: string
    /** "success" is for good-news emptiness, like "nothing overdue". */
    tone?: 'neutral' | 'success'
  }>(),
  { message: undefined, icon: 'pi pi-inbox', tone: 'neutral' },
)
</script>

<template>
  <div class="empty-state" :class="`empty-state--${tone}`">
    <span class="empty-state__icon" aria-hidden="true"><i :class="icon" /></span>
    <p class="empty-state__title">{{ title }}</p>
    <p v-if="message" class="empty-state__message">{{ message }}</p>
    <div v-if="$slots.default" class="empty-state__actions">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  padding: 2rem 1.5rem;
  text-align: center;
}

.empty-state__icon {
  display: grid;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  margin-bottom: 0.5rem;
  background: var(--bd-surface-subtle);
  border: 1px solid var(--bd-border);
  border-radius: 50%;
  color: var(--bd-text-muted);
}

.empty-state--success .empty-state__icon {
  background: var(--bd-success-tint);
  border-color: transparent;
  color: var(--bd-success);
}

.empty-state__title {
  font-weight: 600;
}

.empty-state__message {
  max-width: 28rem;
  color: var(--bd-text-muted);
  font-size: var(--bd-text-sm);
}

.empty-state__actions {
  margin-top: 0.75rem;
}
</style>
