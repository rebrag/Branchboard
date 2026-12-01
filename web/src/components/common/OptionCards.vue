<script setup lang="ts" generic="T extends string">
import { useId } from 'vue'

import type { OptionCard } from './optionCard'

/**
 * A single-choice group presented as selectable cards. Underneath it is a plain radio group
 * in a fieldset, so arrow keys, labels and screen readers work without any extra scripting.
 */

withDefaults(
  defineProps<{
    legend: string
    /** Radio group name. Must be unique on the page. */
    name: string
    options: OptionCard<T>[]
    error?: string
    /** Columns at desktop width. Cards stack on narrow screens. */
    columns?: 2 | 3
  }>(),
  { error: undefined, columns: 2 },
)

// `undefined` is accepted because VeeValidate field refs are typed as possibly undefined.
const model = defineModel<T | null | undefined>({ required: true })

const errorId = useId()
</script>

<template>
  <fieldset
    class="option-cards"
    :aria-invalid="error ? 'true' : undefined"
    :aria-describedby="error ? errorId : undefined"
  >
    <legend class="option-cards__legend">{{ legend }}</legend>

    <div class="option-cards__grid" :class="`option-cards__grid--${columns}`">
      <label
        v-for="option in options"
        :key="option.value"
        class="option-card"
        :class="{
          'is-selected': model === option.value,
          'is-disabled': option.disabled,
          'is-invalid': !!error,
        }"
      >
        <input
          v-model="model"
          type="radio"
          class="option-card__input"
          :name="name"
          :value="option.value"
          :disabled="option.disabled"
        />
        <span class="option-card__radio" aria-hidden="true" />
        <span v-if="option.icon" class="option-card__icon" aria-hidden="true">
          <i :class="option.icon" />
        </span>
        <span class="option-card__text">
          <span class="option-card__label">{{ option.label }}</span>
          <span v-if="option.description" class="option-card__description">
            {{ option.description }}
          </span>
          <span v-if="option.meta" class="option-card__meta">{{ option.meta }}</span>
        </span>
      </label>
    </div>

    <p v-if="error" :id="errorId" class="field__error option-cards__error">
      <i class="pi pi-exclamation-circle" aria-hidden="true" />
      <span>{{ error }}</span>
    </p>
  </fieldset>
</template>

<style scoped>
.option-cards__legend {
  margin-bottom: 0.5rem;
  padding: 0;
  font-size: var(--bd-text-sm);
  font-weight: 600;
}

.option-cards__grid {
  display: grid;
  gap: 0.75rem;
}

.option-cards__grid--2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.option-cards__grid--3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.option-card {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  padding: 1rem;
  background: var(--bd-surface);
  border: 1px solid var(--bd-border-strong);
  border-radius: var(--bd-radius);
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease,
    box-shadow 0.15s ease;
}

.option-card:hover:not(.is-disabled) {
  border-color: var(--bd-primary);
}

.option-card.is-selected {
  background: var(--bd-primary-tint);
  border-color: var(--bd-primary);
  box-shadow: inset 0 0 0 1px var(--bd-primary);
}

.option-card.is-invalid:not(.is-selected) {
  border-color: var(--bd-danger-border);
}

.option-card.is-disabled {
  background: var(--bd-surface-subtle);
  color: var(--bd-text-muted);
  cursor: not-allowed;
}

/* The real radio stays in the accessibility tree and takes focus; the ring shows on the card. */
.option-card__input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
}

.option-card:has(.option-card__input:focus-visible) {
  box-shadow: var(--bd-focus-ring);
}

.option-card__radio {
  position: relative;
  flex: none;
  width: 1.125rem;
  height: 1.125rem;
  margin-top: 0.1875rem;
  background: var(--bd-surface);
  border: 1.5px solid var(--bd-border-strong);
  border-radius: 50%;
  transition: border-color 0.15s ease;
}

.option-card.is-selected .option-card__radio {
  border-color: var(--bd-primary);
}

.option-card.is-selected .option-card__radio::after {
  content: '';
  position: absolute;
  inset: 3px;
  background: var(--bd-primary);
  border-radius: 50%;
}

.option-card__icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 2rem;
  height: 2rem;
  background: var(--bd-primary-tint-strong);
  border-radius: var(--bd-radius-sm);
  color: var(--bd-primary);
}

.option-card.is-disabled .option-card__icon {
  background: var(--bd-border);
  color: var(--bd-text-muted);
}

.option-card__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.125rem;
  min-width: 0;
}

.option-card__label {
  font-weight: 650;
  line-height: 1.35;
}

.option-card__description {
  color: var(--bd-text-muted);
  font-size: var(--bd-text-sm);
  line-height: 1.4;
}

.option-card__meta {
  align-self: flex-start;
  margin-top: 0.5rem;
  padding: 0.125rem 0.5rem;
  background: var(--bd-surface);
  border: 1px solid var(--bd-border);
  border-radius: 999px;
  color: var(--bd-text-muted);
  font-size: var(--bd-text-xs);
  font-weight: 600;
  white-space: nowrap;
}

.option-cards__error {
  margin-top: 0.5rem;
}

@media (max-width: 860px) {
  .option-cards__grid--3 {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 640px) {
  .option-cards__grid--2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
