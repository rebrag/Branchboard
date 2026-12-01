<script setup lang="ts">
import { useAccountWizardStore, type StepState } from '@/stores/accountWizard'

const wizard = useAccountWizardStore()

const STATUS_TEXT: Record<StepState['status'], string> = {
  current: 'current step',
  complete: 'completed',
  attention: 'needs attention',
  upcoming: 'not started',
}
</script>

<template>
  <nav class="progress" aria-label="Account opening progress">
    <ol class="progress__list">
      <li
        v-for="step in wizard.steps"
        :key="step.id"
        class="progress__item"
        :class="[`is-${step.status}`, { 'is-reachable': step.reachable }]"
      >
        <!-- The current step is not a control; steps already reached are buttons back to them. -->
        <component
          :is="step.status !== 'current' && step.reachable ? 'button' : 'span'"
          class="progress__step"
          :type="step.status !== 'current' && step.reachable ? 'button' : undefined"
          :aria-current="step.status === 'current' ? 'step' : undefined"
          @click="step.status !== 'current' && step.reachable ? wizard.goTo(step.id) : undefined"
        >
          <span class="progress__marker" aria-hidden="true">
            <i v-if="step.status === 'complete'" class="pi pi-check" />
            <i v-else-if="step.status === 'attention'" class="pi pi-exclamation-triangle" />
            <template v-else>{{ step.index + 1 }}</template>
          </span>
          <span class="progress__label">
            <span class="sr-only">Step {{ step.index + 1 }}: </span>{{ step.label }}
            <span class="sr-only">, {{ STATUS_TEXT[step.status] }}</span>
          </span>
        </component>
      </li>
    </ol>
  </nav>
</template>

<style scoped>
.progress__list {
  display: flex;
  align-items: stretch;
  background: var(--bd-surface);
  border: 1px solid var(--bd-border);
  border-radius: var(--bd-radius);
  box-shadow: var(--bd-shadow-sm);
  overflow: hidden;
}

.progress__item {
  position: relative;
  display: flex;
  flex: 1;
  min-width: 0;
}

.progress__item + .progress__item {
  border-left: 1px solid var(--bd-border);
}

.progress__step {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 0.625rem;
  min-width: 0;
  padding: 0.75rem 0.875rem;
  background: none;
  border: 0;
  color: var(--bd-text-muted);
  font: inherit;
  font-size: var(--bd-text-sm);
  font-weight: 550;
  text-align: left;
}

button.progress__step {
  cursor: pointer;
  transition: background-color 0.15s ease;
}

button.progress__step:hover {
  background: var(--bd-surface-subtle);
}

button.progress__step:focus-visible {
  box-shadow: inset 0 0 0 2px var(--bd-primary);
  border-radius: 0;
}

.progress__marker {
  display: grid;
  place-items: center;
  flex: none;
  width: 1.625rem;
  height: 1.625rem;
  background: var(--bd-surface-subtle);
  border: 1.5px solid var(--bd-border-strong);
  border-radius: 50%;
  font-size: var(--bd-text-xs);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.progress__marker .pi {
  font-size: 0.6875rem;
}

.progress__label {
  min-width: 0;
  line-height: 1.25;
}

.is-current .progress__step {
  background: var(--bd-primary-tint);
  color: var(--bd-primary);
  font-weight: 650;
  box-shadow: inset 0 -3px 0 var(--bd-primary);
}

.is-current .progress__marker {
  background: var(--bd-primary);
  border-color: var(--bd-primary);
  color: #ffffff;
}

.is-complete .progress__step {
  color: var(--bd-text);
}

.is-complete .progress__marker {
  background: var(--bd-success-tint);
  border-color: var(--bd-success);
  color: var(--bd-success);
}

.is-attention .progress__step {
  color: var(--bd-danger);
}

.is-attention .progress__marker {
  background: var(--bd-danger-tint);
  border-color: var(--bd-danger);
  color: var(--bd-danger);
}

/* Tablet: keep every marker, show the label only for the current step. */
@media (max-width: 960px) {
  .progress__item:not(.is-current) {
    flex: 0 0 auto;
  }

  .progress__item:not(.is-current) .progress__label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
  }
}
</style>
