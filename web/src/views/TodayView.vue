<script setup lang="ts">
import Button from 'primevue/button'
import Column from 'primevue/column'
import DataTable from 'primevue/datatable'
import { useToast } from 'primevue/usetoast'
import { computed, onMounted } from 'vue'
import { RouterLink } from 'vue-router'

import type { DashboardAccount } from '@/api/types'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import LoadingState from '@/components/common/LoadingState.vue'
import SectionCard from '@/components/common/SectionCard.vue'
import StatCard from '@/components/common/StatCard.vue'
import TaskList from '@/components/tasks/TaskList.vue'
import type { TaskListItem } from '@/components/tasks/taskListItem'
import { appConfig } from '@/config'
import { describeAccountType } from '@/domain/labels'
import { useDashboardStore } from '@/stores/dashboard'
import { todayDateOnly } from '@/utils/dates'
import { getErrorMessage } from '@/utils/errors'
import {
  formatCompactCurrency,
  formatCurrency,
  formatInstantDate,
  formatLongDate,
  formatMaskedNumber,
  formatNumber,
} from '@/utils/format'

const store = useDashboardStore()
const toast = useToast()
const banker = appConfig.banker

const greeting = computed(() => {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
})

/** The branch's business date once loaded; the device's date until then. */
const today = computed(() => store.data?.businessDate ?? todayDateOnly())

const stats = computed(() => {
  const counts = store.data?.counts
  if (!counts) return []
  return [
    {
      label: 'Due today',
      value: formatNumber(counts.tasksDueToday),
      icon: 'pi pi-calendar',
      hint: `${formatNumber(counts.openTasks)} open follow-ups in total`,
      tone: 'default' as const,
    },
    {
      label: 'Overdue',
      value: formatNumber(counts.overdueTasks),
      icon: 'pi pi-exclamation-circle',
      hint: counts.overdueTasks > 0 ? 'Needs attention' : 'All caught up',
      tone: counts.overdueTasks > 0 ? ('danger' as const) : ('success' as const),
    },
    {
      label: 'Accounts opened',
      value: formatNumber(counts.accountsOpenedLast7Days),
      icon: 'pi pi-plus-circle',
      hint: 'Last 7 days',
      tone: 'default' as const,
    },
    {
      label: 'Customers',
      value: formatNumber(counts.customers),
      icon: 'pi pi-users',
      hint: `${formatCompactCurrency(counts.totalDeposits)} in deposits`,
      tone: 'default' as const,
    },
  ]
})

async function completeTask(task: TaskListItem) {
  try {
    await store.completeTask(task.id)
    toast.add({ severity: 'success', summary: 'Marked as done', detail: task.title, life: 3000 })
  } catch (error) {
    toast.add({
      severity: 'error',
      summary: 'Couldn’t update the task',
      detail: getErrorMessage(error),
      life: 6000,
    })
  }
}

function customerRoute(account: DashboardAccount) {
  return { name: 'customer', params: { id: account.customerId } }
}

onMounted(() => store.load())
</script>

<template>
  <div class="page">
    <header class="page-header">
      <div class="page-header__text">
        <p class="eyebrow">{{ formatLongDate(today) }}</p>
        <h1>{{ greeting }}, {{ banker.firstName }}</h1>
        <p class="page-header__sub">
          Signed in as {{ banker.name }}, {{ banker.title }}, {{ banker.branch }}
        </p>
      </div>
      <div class="page-header__actions">
        <Button as="router-link" to="/customers" label="Find a customer" icon="pi pi-search" />
      </div>
    </header>

    <SectionCard v-if="store.status === 'idle' || store.status === 'loading'" title="Today">
      <LoadingState label="Loading today’s work" />
    </SectionCard>

    <ErrorState
      v-else-if="store.status === 'error'"
      title="We couldn’t load today’s work"
      :message="store.error ?? ''"
      @retry="store.load()"
    />

    <template v-else-if="store.data">
      <section class="stat-grid" aria-label="Summary">
        <StatCard
          v-for="stat in stats"
          :key="stat.label"
          :label="stat.label"
          :value="stat.value"
          :icon="stat.icon"
          :hint="stat.hint"
          :tone="stat.tone"
        />
      </section>

      <div class="two-column">
        <SectionCard title="Due today" :count="store.data.tasksDueToday.length" flush>
          <TaskList
            v-if="store.data.tasksDueToday.length > 0"
            :tasks="store.data.tasksDueToday"
            :today="today"
            :pending-ids="store.pendingTaskIds"
            show-customer
            @complete="completeTask"
          />
          <EmptyState
            v-else
            title="Nothing due today"
            message="Follow-ups you add from a customer profile will show up here on their due date."
            icon="pi pi-check-circle"
            tone="success"
          />
        </SectionCard>

        <SectionCard
          title="Overdue"
          :count="store.data.overdueTasks.length"
          :tone="store.data.overdueTasks.length > 0 ? 'danger' : 'default'"
          flush
        >
          <TaskList
            v-if="store.data.overdueTasks.length > 0"
            :tasks="store.data.overdueTasks"
            :today="today"
            :pending-ids="store.pendingTaskIds"
            show-customer
            @complete="completeTask"
          />
          <EmptyState
            v-else
            title="No overdue follow-ups"
            message="Every open follow-up is on schedule."
            icon="pi pi-check-circle"
            tone="success"
          />
        </SectionCard>
      </div>

      <SectionCard title="Recently opened accounts" :count="store.data.recentAccounts.length" flush>
        <div v-if="store.data.recentAccounts.length > 0" class="table-scroll">
          <DataTable
            :value="store.data.recentAccounts"
            data-key="id"
            aria-label="Accounts opened in the last 7 days"
          >
            <Column header="Customer">
              <template #body="{ data }: { data: DashboardAccount }">
                <RouterLink :to="customerRoute(data)" class="cell-primary__title">
                  {{ data.customerName }}
                </RouterLink>
              </template>
            </Column>
            <Column header="Account">
              <template #body="{ data }: { data: DashboardAccount }">
                <div class="cell-primary">
                  <span>{{ data.nickname }}</span>
                  <span class="cell-primary__sub numeric">
                    {{ describeAccountType(data.type, data.termMonths) }} ·
                    {{ formatMaskedNumber(data.maskedNumber) }}
                  </span>
                </div>
              </template>
            </Column>
            <Column header="Ownership" field="ownership" />
            <Column header="Opened">
              <template #body="{ data }: { data: DashboardAccount }">
                {{ formatInstantDate(data.openedAt) }}
              </template>
            </Column>
            <Column header="Balance" header-class="text-right" body-class="text-right numeric">
              <template #body="{ data }: { data: DashboardAccount }">
                {{ formatCurrency(data.balance) }}
              </template>
            </Column>
          </DataTable>
        </div>
        <EmptyState
          v-else
          title="No accounts opened in the last 7 days"
          message="Open an account from any customer profile and it will be listed here."
          icon="pi pi-plus-circle"
        />
      </SectionCard>
    </template>
  </div>
</template>

<style scoped>
.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1rem;
}

@media (max-width: 960px) {
  .stat-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 480px) {
  .stat-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
