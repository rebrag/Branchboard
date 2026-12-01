<script setup lang="ts">
import Tag from 'primevue/tag'

import type { CustomerDetail } from '@/api/types'
import { SEGMENT_LABELS, SEGMENT_SEVERITY } from '@/domain/labels'
import { formatDate, formatMonthYear, fullName, initials } from '@/utils/format'

defineProps<{ customer: CustomerDetail }>()
</script>

<template>
  <section class="customer-header" aria-labelledby="customer-name">
    <div class="customer-header__top">
      <span class="customer-header__avatar" aria-hidden="true">{{ initials(customer) }}</span>

      <div class="customer-header__identity">
        <div class="customer-header__name-row">
          <h1 id="customer-name">{{ fullName(customer) }}</h1>
          <Tag
            :value="SEGMENT_LABELS[customer.segment]"
            :severity="SEGMENT_SEVERITY[customer.segment]"
          />
        </div>
        <p class="muted">
          Customer since {{ formatMonthYear(customer.customerSince) }} · ID
          <span class="numeric">{{ customer.id }}</span>
        </p>
      </div>

      <div v-if="$slots.actions" class="customer-header__actions">
        <slot name="actions" />
      </div>
    </div>

    <dl class="customer-header__details">
      <div class="detail">
        <dt><i class="pi pi-envelope" aria-hidden="true" /> Email</dt>
        <dd>
          <a :href="`mailto:${customer.email}`">{{ customer.email }}</a>
        </dd>
      </div>
      <div class="detail">
        <dt><i class="pi pi-phone" aria-hidden="true" /> Phone</dt>
        <dd class="numeric">{{ customer.phone }}</dd>
      </div>
      <div class="detail detail--wide">
        <dt><i class="pi pi-map-marker" aria-hidden="true" /> Address</dt>
        <dd>{{ customer.address }}</dd>
      </div>
      <div class="detail">
        <dt><i class="pi pi-calendar" aria-hidden="true" /> Date of birth</dt>
        <dd>{{ formatDate(customer.dateOfBirth) }}</dd>
      </div>
      <div class="detail">
        <dt><i class="pi pi-id-card" aria-hidden="true" /> SSN</dt>
        <dd class="numeric" :aria-label="`ending in ${customer.maskedSsn.slice(-4)}`">
          {{ customer.maskedSsn }}
        </dd>
      </div>
    </dl>
  </section>
</template>

<style scoped>
.customer-header {
  background: var(--bd-surface);
  border: 1px solid var(--bd-border);
  border-radius: var(--bd-radius);
  box-shadow: var(--bd-shadow-sm);
}

.customer-header__top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem 1.25rem;
  padding: 1.25rem 1.5rem;
}

.customer-header__avatar {
  display: grid;
  place-items: center;
  flex: none;
  width: 3.5rem;
  height: 3.5rem;
  background: var(--bd-primary-tint-strong);
  border-radius: 50%;
  color: var(--bd-primary);
  font-size: var(--bd-text-lg);
  font-weight: 700;
  letter-spacing: 0.02em;
}

.customer-header__identity {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 14rem;
}

.customer-header__name-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 0.75rem;
}

.customer-header__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.customer-header__details {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, auto));
  gap: 1rem 2rem;
  padding: 1rem 1.5rem 1.25rem;
  background: var(--bd-surface-subtle);
  border-top: 1px solid var(--bd-border);
  border-radius: 0 0 var(--bd-radius) var(--bd-radius);
}

.detail {
  min-width: 0;
}

.detail dt {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  margin-bottom: 0.125rem;
  color: var(--bd-text-muted);
  font-size: var(--bd-text-xs);
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.detail dt .pi {
  font-size: 0.75rem;
}

.detail dd {
  overflow-wrap: anywhere;
}

@media (max-width: 1100px) {
  .customer-header__details {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .detail--wide {
    grid-column: 1 / -1;
  }
}

@media (max-width: 560px) {
  .customer-header__details {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
