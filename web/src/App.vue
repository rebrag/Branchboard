<script setup lang="ts">
import ConfirmDialog from 'primevue/confirmdialog'
import Toast from 'primevue/toast'
import { RouterView } from 'vue-router'

import AppFooter from '@/components/layout/AppFooter.vue'
import AppHeader from '@/components/layout/AppHeader.vue'
import { useDemoStore } from '@/stores/demo'

const demo = useDemoStore()
</script>

<template>
  <a class="skip-link" href="#main-content">Skip to main content</a>

  <div class="app-shell">
    <AppHeader />

    <main id="main-content" class="app-main" tabindex="-1">
      <!--
        Keyed by path so each customer gets a fresh view instance, and by dataVersion so a
        demo reset reloads whatever screen is open.
      -->
      <RouterView v-slot="{ Component, route }">
        <component :is="Component" :key="`${route.path}:${demo.dataVersion}`" />
      </RouterView>
    </main>

    <AppFooter />
  </div>

  <Toast position="bottom-right" />
  <ConfirmDialog :style="{ width: '28rem' }" :breakpoints="{ '640px': '92vw' }" />
</template>
