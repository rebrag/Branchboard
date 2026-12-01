<script setup lang="ts">
import Button from 'primevue/button'
import Tag from 'primevue/tag'
import { RouterLink } from 'vue-router'

import type { DateOnlyString } from '@/api/types'
import type { TagSeverity } from '@/domain/labels'
import { describeDueDate, formatDate, type DueTone } from '@/utils/format'

import type { TaskListItem } from './taskListItem'

const props = withDefaults(
  defineProps<{
    tasks: TaskListItem[]
    /** The date "due today" and "overdue" are measured against. */
    today: DateOnlyString
    /** Ids of tasks with an update in flight; their button shows a spinner. */
    pendingIds?: number[]
    /** Show a link to each task's customer (used on the Today view). */
    showCustomer?: boolean
  }>(),
  { pendingIds: () => [], showCustomer: false },
)

const emit = defineEmits<{ complete: [task: TaskListItem] }>()

const DUE_SEVERITY: Record<DueTone, TagSeverity> = {
  overdue: 'danger',
  today: 'info',
  upcoming: 'secondary',
}

function due(task: TaskListItem) {
  return describeDueDate(task.dueDate, props.today)
}
</script>

<template>
  <ul class="task-list">
    <li
      v-for="task in tasks"
      :key="task.id"
      class="task"
      :class="{
        'task--done': task.status === 'Done',
        'task--overdue': task.status === 'Open' && due(task).tone === 'overdue',
      }"
    >
      <Button
        v-if="task.status === 'Open'"
        class="task__action"
        icon="pi pi-check"
        severity="secondary"
        outlined
        rounded
        size="small"
        :loading="pendingIds.includes(task.id)"
        :aria-label="`Mark “${task.title}” as done`"
        title="Mark as done"
        @click="emit('complete', task)"
      />
      <span v-else class="task__done-mark" aria-hidden="true"><i class="pi pi-check" /></span>

      <div class="task__body">
        <p class="task__title">{{ task.title }}</p>
        <p v-if="showCustomer && task.customerName" class="task__meta">
          <RouterLink :to="{ name: 'customer', params: { id: task.customerId } }">
            {{ task.customerName }}
          </RouterLink>
        </p>
      </div>

      <Tag v-if="task.status === 'Done'" value="Done" severity="success" />
      <Tag
        v-else
        :value="due(task).label"
        :severity="DUE_SEVERITY[due(task).tone]"
        :title="`Due ${formatDate(task.dueDate)}`"
      />
    </li>
  </ul>
</template>

<style scoped>
.task {
  display: flex;
  align-items: center;
  gap: 0.875rem;
  padding: 0.75rem 1.25rem;
  border-bottom: 1px solid var(--bd-border);
}

.task:last-child {
  border-bottom: 0;
}

.task--overdue {
  background: linear-gradient(90deg, var(--bd-danger-tint), transparent 60%);
}

.task__action {
  flex: none;
}

.task__done-mark {
  display: grid;
  place-items: center;
  flex: none;
  width: 2rem;
  height: 2rem;
  background: var(--bd-success-tint);
  border-radius: 50%;
  color: var(--bd-success);
  font-size: var(--bd-text-sm);
}

.task__body {
  flex: 1;
  min-width: 0;
}

.task__title {
  font-weight: 550;
  line-height: 1.35;
}

.task--done .task__title {
  color: var(--bd-text-muted);
  text-decoration: line-through;
}

.task__meta {
  font-size: var(--bd-text-sm);
}
</style>
