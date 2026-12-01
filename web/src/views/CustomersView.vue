<script setup lang="ts">
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable, { type DataTablePageEvent, type DataTableRowClickEvent } from 'primevue/datatable'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import Tag from 'primevue/tag'
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'

import type { CustomerSummary } from '@/api/types'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import LoadingState from '@/components/common/LoadingState.vue'
import SectionCard from '@/components/common/SectionCard.vue'
import { useDebouncedRef } from '@/composables/useDebouncedRef'
import { SEGMENT_LABELS, SEGMENT_SEVERITY } from '@/domain/labels'
import { useCustomersStore } from '@/stores/customers'
import { formatDate, formatNumber, fullName, pluralize } from '@/utils/format'

const store = useCustomersStore()
const router = useRouter()

// The input updates instantly; the search runs once typing pauses.
const searchText = ref(store.query)
const debouncedSearch = useDebouncedRef(searchText, 300)

watch(debouncedSearch, (value) => {
  if (value.trim() !== store.query.trim()) void store.setQuery(value)
})

const hasQuery = computed(() => store.query.trim().length > 0)

const resultSummary = computed(() => {
  if (!store.result) return ''
  const total = store.result.totalCount
  if (hasQuery.value) {
    return total === 0
      ? `No customers match “${store.query.trim()}”`
      : `${pluralize(total, 'customer')} matching “${store.query.trim()}”`
  }
  return pluralize(total, 'customer')
})

function clearSearch() {
  searchText.value = ''
  void store.setQuery('')
}

function onPage(event: DataTablePageEvent) {
  void store.setPage(event.page + 1, event.rows)
}

function onRowClick(event: DataTableRowClickEvent) {
  // The name is a real link (keyboard and "open in new tab" friendly). Clicking anywhere
  // else in the row is a convenience for mouse and touch.
  const target = event.originalEvent.target as HTMLElement | null
  if (target?.closest('a, button')) return
  void router.push({ name: 'customer', params: { id: (event.data as CustomerSummary).id } })
}

onMounted(() => store.search())
</script>

<template>
  <div class="page">
    <header class="page-header">
      <div class="page-header__text">
        <h1>Customers</h1>
        <p class="page-header__sub">Search by name, email or phone number.</p>
      </div>
    </header>

    <div class="search" role="search">
      <label for="customer-search" class="sr-only">Search customers</label>
      <IconField class="search__field">
        <InputIcon class="pi pi-search" aria-hidden="true" />
        <InputText
          id="customer-search"
          v-model="searchText"
          type="text"
          inputmode="search"
          placeholder="Search customers"
          autocomplete="off"
          aria-describedby="customer-search-summary"
          fluid
        />
      </IconField>
      <Button
        v-if="searchText.length > 0"
        label="Clear"
        severity="secondary"
        text
        @click="clearSearch"
      />
      <p id="customer-search-summary" class="search__summary" role="status" aria-live="polite">
        {{ resultSummary }}
      </p>
    </div>

    <SectionCard v-if="store.status === 'idle' || store.status === 'loading'" title="Customers">
      <LoadingState label="Loading customers" :rows="6" />
    </SectionCard>

    <ErrorState
      v-else-if="store.status === 'error'"
      title="We couldn’t load customers"
      :message="store.error ?? ''"
      @retry="store.search()"
    />

    <SectionCard v-else-if="store.result" title="Results" :count="store.result.totalCount" flush>
      <EmptyState
        v-if="store.result.totalCount === 0"
        :title="hasQuery ? `No customers match “${store.query.trim()}”` : 'No customers yet'"
        :message="
          hasQuery
            ? 'Check the spelling, or try part of a name, an email address or the last digits of a phone number.'
            : 'Reset the demo data from the footer to restore the sample customers.'
        "
        icon="pi pi-search"
      >
        <Button
          v-if="hasQuery"
          label="Clear search"
          severity="secondary"
          outlined
          @click="clearSearch"
        />
      </EmptyState>

      <div v-else class="table-scroll">
        <DataTable
          :value="store.result.items"
          data-key="id"
          lazy
          paginator
          :rows="store.pageSize"
          :first="(store.page - 1) * store.pageSize"
          :total-records="store.result.totalCount"
          :rows-per-page-options="[10, 25]"
          :loading="store.searching"
          :always-show-paginator="false"
          row-hover
          class="customers-table"
          aria-label="Customer search results"
          @page="onPage"
          @row-click="onRowClick"
        >
          <Column header="Customer">
            <template #body="{ data }: { data: CustomerSummary }">
              <div class="cell-primary">
                <RouterLink
                  :to="{ name: 'customer', params: { id: data.id } }"
                  class="cell-primary__title"
                >
                  {{ fullName(data) }}
                </RouterLink>
                <span class="cell-primary__sub">{{ data.email }}</span>
              </div>
            </template>
          </Column>
          <Column header="Phone" body-class="numeric nowrap">
            <template #body="{ data }: { data: CustomerSummary }">{{ data.phone }}</template>
          </Column>
          <Column header="Segment">
            <template #body="{ data }: { data: CustomerSummary }">
              <Tag
                :value="SEGMENT_LABELS[data.segment]"
                :severity="SEGMENT_SEVERITY[data.segment]"
              />
            </template>
          </Column>
          <Column header="Customer since" body-class="nowrap">
            <template #body="{ data }: { data: CustomerSummary }">
              {{ formatDate(data.customerSince) }}
            </template>
          </Column>
          <Column header="Accounts" header-class="text-right" body-class="text-right numeric">
            <template #body="{ data }: { data: CustomerSummary }">
              {{ formatNumber(data.accountCount) }}
            </template>
          </Column>
          <Column
            header="Open follow-ups"
            header-class="text-right"
            body-class="text-right numeric"
          >
            <template #body="{ data }: { data: CustomerSummary }">
              <span :class="{ muted: data.openTaskCount === 0 }">
                {{ formatNumber(data.openTaskCount) }}
              </span>
            </template>
          </Column>
        </DataTable>
      </div>
    </SectionCard>
  </div>
</template>

<style scoped>
.search {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 0.75rem;
}

.search__field {
  flex: 1 1 20rem;
  max-width: 32rem;
}

.search__summary {
  margin-left: auto;
  color: var(--bd-text-muted);
  font-size: var(--bd-text-sm);
}

.customers-table :deep(.p-datatable-tbody > tr) {
  cursor: pointer;
}

.customers-table :deep(.nowrap) {
  white-space: nowrap;
}
</style>
