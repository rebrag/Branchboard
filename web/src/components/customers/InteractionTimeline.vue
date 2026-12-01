<script setup lang="ts">
import Tag from 'primevue/tag'

import type { Interaction } from '@/api/types'
import { INTERACTION_TYPE_ICONS, INTERACTION_TYPE_LABELS } from '@/domain/labels'
import { formatDateTime } from '@/utils/format'

withDefaults(
  defineProps<{
    /** Newest first. */
    interactions: Interaction[]
    /** Id of an entry recorded moments ago, to flag it as new. */
    highlightId?: number | null
  }>(),
  { highlightId: null },
)
</script>

<template>
  <ol class="timeline">
    <li
      v-for="interaction in interactions"
      :key="interaction.id"
      class="timeline__item"
      :class="{ 'timeline__item--new': interaction.id === highlightId }"
    >
      <span class="timeline__marker" aria-hidden="true">
        <i :class="INTERACTION_TYPE_ICONS[interaction.type]" />
      </span>
      <div class="timeline__content">
        <p class="timeline__heading">
          <span class="timeline__type">{{ INTERACTION_TYPE_LABELS[interaction.type] }}</span>
          <Tag v-if="interaction.id === highlightId" value="New" severity="success" />
          <time class="timeline__time" :datetime="interaction.createdAt">
            {{ formatDateTime(interaction.createdAt) }}
          </time>
        </p>
        <p class="timeline__summary">{{ interaction.summary }}</p>
        <p class="timeline__author">Logged by {{ interaction.createdBy }}</p>
      </div>
    </li>
  </ol>
</template>

<style scoped>
.timeline {
  display: flex;
  flex-direction: column;
}

.timeline__item {
  position: relative;
  display: flex;
  gap: 0.875rem;
  padding-bottom: 1.25rem;
}

/* The connecting line between entries. */
.timeline__item:not(:last-child)::before {
  content: '';
  position: absolute;
  top: 2.25rem;
  bottom: 0;
  left: calc(1.125rem - 1px);
  width: 2px;
  background: var(--bd-border);
}

.timeline__item:last-child {
  padding-bottom: 0;
}

.timeline__marker {
  display: grid;
  place-items: center;
  flex: none;
  width: 2.25rem;
  height: 2.25rem;
  background: var(--bd-primary-tint);
  border-radius: 50%;
  color: var(--bd-primary);
  font-size: var(--bd-text-sm);
}

.timeline__item--new .timeline__marker {
  background: var(--bd-success-tint);
  color: var(--bd-success);
}

.timeline__content {
  flex: 1;
  min-width: 0;
  padding-top: 0.25rem;
}

.timeline__heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 0.5rem;
}

.timeline__type {
  font-weight: 650;
}

.timeline__time {
  margin-left: auto;
  color: var(--bd-text-muted);
  font-size: var(--bd-text-sm);
  white-space: nowrap;
}

.timeline__summary {
  margin-top: 0.125rem;
  overflow-wrap: anywhere;
}

.timeline__author {
  margin-top: 0.25rem;
  color: var(--bd-text-muted);
  font-size: var(--bd-text-xs);
}
</style>
