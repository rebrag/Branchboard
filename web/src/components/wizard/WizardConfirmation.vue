<script setup lang="ts">
import Button from 'primevue/button'
import { onMounted, ref } from 'vue'

import type { OpenAccountResponse } from '@/api/types'
import { describeAccountType, OWNERSHIP_LABELS } from '@/domain/labels'
import { formatCurrency, formatDateTime, formatMaskedNumber } from '@/utils/format'

defineProps<{
  result: OpenAccountResponse
  customerId: number
  customerName: string
}>()

defineEmits<{ openAnother: [] }>()

// Move focus to the confirmation so keyboard and screen-reader users land on the outcome.
const heading = ref<HTMLElement | null>(null)
onMounted(() => heading.value?.focus())
</script>

<template>
  <section class="confirmation" aria-labelledby="confirmation-heading">
    <div class="confirmation__hero" role="status">
      <span class="confirmation__icon" aria-hidden="true"><i class="pi pi-check" /></span>
      <div>
        <h2 id="confirmation-heading" ref="heading" tabindex="-1">Account opened</h2>
        <p class="muted">
          {{ result.account.nickname }} is now active for {{ customerName }} and has been added to
          their profile.
        </p>
      </div>
    </div>

    <dl class="confirmation__details">
      <div class="confirmation__detail confirmation__detail--primary">
        <dt>Opening balance</dt>
        <dd class="numeric">{{ formatCurrency(result.account.balance) }}</dd>
      </div>
      <div class="confirmation__detail">
        <dt>Account</dt>
        <dd>{{ result.account.nickname }}</dd>
      </div>
      <div class="confirmation__detail">
        <dt>Product</dt>
        <dd>{{ describeAccountType(result.account.type, result.account.termMonths) }}</dd>
      </div>
      <div class="confirmation__detail">
        <dt>Account number</dt>
        <dd class="numeric">{{ formatMaskedNumber(result.account.maskedNumber) }}</dd>
      </div>
      <div class="confirmation__detail">
        <dt>Ownership</dt>
        <dd>
          {{ OWNERSHIP_LABELS[result.account.ownership] }}
          <template v-if="result.account.jointOwnerName">
            with {{ result.account.jointOwnerName }}
          </template>
        </dd>
      </div>
      <div class="confirmation__detail">
        <dt>Opened</dt>
        <dd>{{ formatDateTime(result.account.openedAt) }}</dd>
      </div>
      <div v-if="result.fundingAccount" class="confirmation__detail">
        <dt>Funded from</dt>
        <dd>
          {{ result.fundingAccount.nickname }}
          <span class="muted numeric">
            (now {{ formatCurrency(result.fundingAccount.balance) }})
          </span>
        </dd>
      </div>
    </dl>

    <div class="confirmation__timeline">
      <p class="eyebrow">Added to the interaction timeline</p>
      <p>{{ result.interaction.summary }}</p>
      <p class="muted confirmation__timeline-meta">
        Logged by {{ result.interaction.createdBy }} ·
        {{ formatDateTime(result.interaction.createdAt) }}
      </p>
    </div>

    <div class="confirmation__actions">
      <Button
        as="router-link"
        :to="{ name: 'customer', params: { id: customerId } }"
        label="Back to customer profile"
        icon="pi pi-arrow-left"
      />
      <Button
        label="Open another account"
        icon="pi pi-plus"
        severity="secondary"
        outlined
        @click="$emit('openAnother')"
      />
    </div>
  </section>
</template>

<style scoped>
.confirmation {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
  padding: 1.5rem;
  background: var(--bd-surface);
  border: 1px solid var(--bd-border);
  border-radius: var(--bd-radius);
  box-shadow: var(--bd-shadow-sm);
}

.confirmation__hero {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.confirmation__icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 3rem;
  height: 3rem;
  background: var(--bd-success);
  border-radius: 50%;
  color: #ffffff;
  font-size: var(--bd-text-lg);
  animation: confirmation-pop 0.3s ease-out;
}

@keyframes confirmation-pop {
  from {
    opacity: 0;
    transform: scale(0.6);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

.confirmation__details {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1.25rem 2rem;
  padding: 1.25rem;
  background: var(--bd-surface-subtle);
  border: 1px solid var(--bd-border);
  border-radius: var(--bd-radius);
}

.confirmation__detail dt {
  color: var(--bd-text-muted);
  font-size: var(--bd-text-xs);
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.confirmation__detail dd {
  font-weight: 600;
  overflow-wrap: anywhere;
}

.confirmation__detail--primary dd {
  font-size: var(--bd-text-xl);
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.2;
}

.confirmation__timeline {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding-left: 1rem;
  border-left: 3px solid var(--bd-success);
}

.confirmation__timeline-meta {
  font-size: var(--bd-text-sm);
}

.confirmation__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

@media (max-width: 860px) {
  .confirmation__details {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 480px) {
  .confirmation__details {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
