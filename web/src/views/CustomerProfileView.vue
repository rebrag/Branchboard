<script setup lang="ts">
import Button from 'primevue/button'
import { useToast } from 'primevue/usetoast'
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'

import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import LoadingState from '@/components/common/LoadingState.vue'
import SectionCard from '@/components/common/SectionCard.vue'
import AccountsList from '@/components/customers/AccountsList.vue'
import AddFollowUpDialog from '@/components/customers/AddFollowUpDialog.vue'
import CustomerHeader from '@/components/customers/CustomerHeader.vue'
import InteractionTimeline from '@/components/customers/InteractionTimeline.vue'
import LogInteractionDialog from '@/components/customers/LogInteractionDialog.vue'
import TaskList from '@/components/tasks/TaskList.vue'
import type { TaskListItem } from '@/components/tasks/taskListItem'
import { useAccountWizardStore } from '@/stores/accountWizard'
import { useCustomerProfileStore } from '@/stores/customerProfile'
import { todayDateOnly } from '@/utils/dates'
import { getErrorMessage } from '@/utils/errors'
import { fullName } from '@/utils/format'

const props = defineProps<{ customerId: number }>()

const store = useCustomerProfileStore()
const wizard = useAccountWizardStore()
const toast = useToast()

const logInteractionVisible = ref(false)
const addFollowUpVisible = ref(false)
const today = todayDateOnly()

const customer = computed(() => (store.customer?.id === props.customerId ? store.customer : null))

const openTaskCount = computed(
  () => customer.value?.tasks.filter((task) => task.status === 'Open').length ?? 0,
)

/** The account and timeline entry just created by the wizard for this customer, if any. */
const justOpened = computed(() =>
  wizard.customerId === props.customerId && wizard.submitStatus === 'success'
    ? wizard.result
    : null,
)

const openAccountRoute = computed(() => ({
  name: 'open-account',
  params: { id: props.customerId },
}))

async function completeTask(task: TaskListItem) {
  try {
    await store.setTaskStatus(task.id, 'Done')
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

onMounted(() => store.load(props.customerId))
</script>

<template>
  <div class="page">
    <nav aria-label="Breadcrumb">
      <ol class="breadcrumb">
        <li><RouterLink to="/customers">Customers</RouterLink></li>
        <li aria-current="page">{{ customer ? fullName(customer) : 'Customer profile' }}</li>
      </ol>
    </nav>

    <SectionCard v-if="!customer && store.status !== 'error'" title="Customer profile">
      <LoadingState label="Loading customer profile" :rows="5" />
    </SectionCard>

    <template v-else-if="!customer">
      <EmptyState
        v-if="store.notFound"
        title="Customer not found"
        message="This customer doesn’t exist. They may have been removed by a demo data reset."
        icon="pi pi-user-minus"
      >
        <Button
          as="router-link"
          to="/customers"
          label="Back to customers"
          icon="pi pi-arrow-left"
        />
      </EmptyState>
      <ErrorState
        v-else
        title="We couldn’t load this customer"
        :message="store.error ?? ''"
        @retry="store.load(customerId)"
      />
    </template>

    <template v-else>
      <CustomerHeader :customer="customer">
        <template #actions>
          <Button
            label="Log interaction"
            icon="pi pi-comment"
            severity="secondary"
            outlined
            @click="logInteractionVisible = true"
          />
          <Button
            label="Add follow-up"
            icon="pi pi-calendar-plus"
            severity="secondary"
            outlined
            @click="addFollowUpVisible = true"
          />
          <Button
            as="router-link"
            :to="openAccountRoute"
            label="Open new account"
            icon="pi pi-plus"
          />
        </template>
      </CustomerHeader>

      <div class="two-column profile-grid">
        <div class="stack">
          <SectionCard title="Accounts" :count="customer.accounts.length" flush>
            <AccountsList
              v-if="customer.accounts.length > 0"
              :accounts="customer.accounts"
              :highlight-id="justOpened?.account.id"
            />
            <EmptyState
              v-else
              title="No accounts yet"
              message="Open this customer’s first account to get started."
              icon="pi pi-wallet"
            >
              <Button
                as="router-link"
                :to="openAccountRoute"
                label="Open new account"
                icon="pi pi-plus"
              />
            </EmptyState>
          </SectionCard>

          <SectionCard title="Follow-up tasks" :count="openTaskCount" flush>
            <template #actions>
              <Button
                label="Add"
                icon="pi pi-plus"
                size="small"
                severity="secondary"
                text
                aria-label="Add follow-up"
                @click="addFollowUpVisible = true"
              />
            </template>
            <TaskList
              v-if="customer.tasks.length > 0"
              :tasks="customer.tasks"
              :today="today"
              :pending-ids="store.pendingTaskIds"
              @complete="completeTask"
            />
            <EmptyState
              v-else
              title="No follow-ups"
              message="Add a follow-up so nothing promised to this customer slips."
              icon="pi pi-calendar"
            />
          </SectionCard>
        </div>

        <SectionCard title="Interaction timeline" :count="customer.interactions.length">
          <template #actions>
            <Button
              label="Log"
              icon="pi pi-plus"
              size="small"
              severity="secondary"
              text
              aria-label="Log interaction"
              @click="logInteractionVisible = true"
            />
          </template>
          <InteractionTimeline
            v-if="customer.interactions.length > 0"
            :interactions="customer.interactions"
            :highlight-id="justOpened?.interaction.id"
          />
          <EmptyState
            v-else
            title="No interactions yet"
            message="Log a visit, call, email or note to start this customer’s history."
            icon="pi pi-comments"
          />
        </SectionCard>
      </div>

      <LogInteractionDialog v-model:visible="logInteractionVisible" />
      <AddFollowUpDialog v-model:visible="addFollowUpVisible" />
    </template>
  </div>
</template>
