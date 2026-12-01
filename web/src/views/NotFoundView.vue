<script setup lang="ts">
import Button from 'primevue/button'

import EmptyState from '@/components/common/EmptyState.vue'
</script>

<template>
  <div class="page">
    <h1 class="sr-only">Page not found</h1>
    <EmptyState
      title="Page not found"
      message="The page you’re looking for doesn’t exist or has moved."
      icon="pi pi-compass"
    >
      <Button as="router-link" to="/" label="Go to Today" icon="pi pi-home" />
    </EmptyState>
  </div>
</template>
