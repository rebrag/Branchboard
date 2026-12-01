<script setup lang="ts">
import Tag from 'primevue/tag'
import { computed } from 'vue'

import type { Account } from '@/api/types'
import { ACCOUNT_STATUS_SEVERITY, describeAccountType } from '@/domain/labels'
import { PRODUCTS } from '@/domain/products'
import { formatCurrency, formatInstantDate, formatMaskedNumber } from '@/utils/format'

const props = withDefaults(
  defineProps<{
    accounts: Account[]
    /** Id of an account opened moments ago, to flag it as new. */
    highlightId?: number | null
  }>(),
  { highlightId: null },
)

const totalBalance = computed(() =>
  props.accounts
    .filter((account) => account.status !== 'Closed')
    .reduce((sum, account) => sum + account.balance, 0),
)
</script>

<template>
  <div>
    <ul class="accounts">
      <li
        v-for="account in accounts"
        :key="account.id"
        class="account"
        :class="{
          'account--closed': account.status === 'Closed',
          'account--new': account.id === highlightId,
        }"
      >
        <span class="account__icon" aria-hidden="true"
          ><i :class="PRODUCTS[account.type].icon"
        /></span>

        <div class="account__body">
          <p class="account__name">
            {{ account.nickname }}
            <Tag v-if="account.id === highlightId" value="New" severity="success" />
            <Tag
              v-if="account.status !== 'Active'"
              :value="account.status"
              :severity="ACCOUNT_STATUS_SEVERITY[account.status]"
            />
          </p>
          <p class="account__meta">
            <span>{{ describeAccountType(account.type, account.termMonths) }}</span>
            <span class="numeric" :aria-label="`ending in ${account.maskedNumber.slice(-4)}`">
              {{ formatMaskedNumber(account.maskedNumber) }}
            </span>
            <span v-if="account.ownership === 'Joint'">
              Joint{{ account.jointOwnerName ? ` with ${account.jointOwnerName}` : '' }}
            </span>
            <span>Opened {{ formatInstantDate(account.openedAt) }}</span>
          </p>
        </div>

        <p class="account__balance numeric">
          <span class="sr-only">Balance </span>{{ formatCurrency(account.balance) }}
        </p>
      </li>
    </ul>

    <p class="accounts__total">
      <span>Total deposits</span>
      <span class="numeric">{{ formatCurrency(totalBalance) }}</span>
    </p>
  </div>
</template>

<style scoped>
.account {
  display: flex;
  align-items: center;
  gap: 0.875rem;
  padding: 0.875rem 1.25rem;
  border-bottom: 1px solid var(--bd-border);
}

.account--new {
  background: linear-gradient(90deg, var(--bd-success-tint), transparent 70%);
}

.account__icon {
  display: grid;
  place-items: center;
  flex: none;
  width: 2.25rem;
  height: 2.25rem;
  background: var(--bd-primary-tint);
  border-radius: var(--bd-radius-sm);
  color: var(--bd-primary);
}

.account--closed .account__icon {
  background: var(--bd-surface-subtle);
  color: var(--bd-text-muted);
}

.account__body {
  flex: 1;
  min-width: 0;
}

.account__name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.375rem 0.5rem;
  font-weight: 600;
  line-height: 1.35;
}

.account__meta {
  color: var(--bd-text-muted);
  font-size: var(--bd-text-sm);
}

/* Separators trail their item, so a wrapped line never starts with a dot. */
.account__meta span:not(:last-child)::after {
  content: '·';
  margin: 0 0.375rem;
}

.account__balance {
  flex: none;
  font-size: var(--bd-text-lg);
  font-weight: 650;
  letter-spacing: -0.01em;
}

.account--closed .account__balance,
.account--closed .account__name {
  color: var(--bd-text-muted);
}

.accounts__total {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.75rem 1.25rem;
  background: var(--bd-surface-subtle);
  border-radius: 0 0 var(--bd-radius) var(--bd-radius);
  color: var(--bd-text-muted);
  font-size: var(--bd-text-sm);
  font-weight: 600;
}

.accounts__total .numeric {
  color: var(--bd-text);
}

@media (max-width: 480px) {
  .account {
    flex-wrap: wrap;
  }

  .account__balance {
    width: 100%;
    padding-left: 3.125rem;
  }
}
</style>
