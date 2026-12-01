<script setup lang="ts">
import Tag from 'primevue/tag'
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

import { appConfig } from '@/config'

const route = useRoute()
const banker = appConfig.banker

const navItems = computed(() => [
  { label: 'Today', to: '/', active: route.path === '/' },
  { label: 'Customers', to: '/customers', active: route.path.startsWith('/customers') },
])
</script>

<template>
  <header class="app-header">
    <div class="app-header__inner">
      <RouterLink to="/" class="brand" :aria-label="`${appConfig.appName} home`">
        <svg class="brand__mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
          <rect width="32" height="32" rx="7" fill="#ffffff" fill-opacity="0.12" />
          <path d="M16 6.5 12.5 14h7L16 6.5Z" fill="#ffffff" />
          <rect x="13.25" y="14.75" width="5.5" height="6.25" rx="0.6" fill="#ffffff" />
          <path
            d="M6 24.2c1.7 0 1.7-1.4 3.3-1.4s1.7 1.4 3.4 1.4 1.6-1.4 3.3-1.4 1.7 1.4 3.3 1.4 1.7-1.4 3.4-1.4 1.6 1.4 3.3 1.4"
            fill="none"
            stroke="#8fc1e6"
            stroke-width="1.8"
            stroke-linecap="round"
          />
        </svg>
        <span class="brand__text">
          <span class="brand__app">{{ appConfig.appName }}</span>
          <span class="brand__bank">{{ appConfig.bankName }}</span>
        </span>
      </RouterLink>

      <nav class="app-nav" aria-label="Primary">
        <RouterLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="app-nav__link"
          :class="{ 'is-active': item.active }"
          :aria-current="item.active ? 'page' : undefined"
        >
          {{ item.label }}
        </RouterLink>
      </nav>

      <div class="app-header__end">
        <Tag
          v-if="appConfig.useMocks"
          value="Mock data"
          severity="warn"
          title="API calls are answered by an in-browser mock layer"
        />
        <div
          class="banker"
          role="group"
          :aria-label="`Signed in as ${banker.name}, ${banker.title}, ${banker.branch}`"
        >
          <span class="banker__avatar" aria-hidden="true">{{ banker.initials }}</span>
          <span class="banker__text" aria-hidden="true">
            <span class="banker__name">{{ banker.name }}</span>
            <span class="banker__role">{{ banker.title }} · {{ banker.branch }}</span>
          </span>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  position: sticky;
  top: 0;
  z-index: 100;
  background: var(--bd-navy);
  color: #ffffff;
  box-shadow: 0 1px 0 rgb(0 0 0 / 20%);
}

.app-header__inner {
  display: flex;
  align-items: center;
  gap: 2rem;
  max-width: var(--bd-content-width);
  min-height: 3.75rem;
  margin: 0 auto;
  padding: 0 1.5rem;
}

.brand {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  color: inherit;
  text-decoration: none;
}

.brand:focus-visible,
.app-nav__link:focus-visible {
  box-shadow: 0 0 0 2px #8fc1e6;
}

.brand__mark {
  width: 2rem;
  height: 2rem;
  flex: none;
}

.brand__text {
  display: flex;
  flex-direction: column;
  line-height: 1.15;
}

.brand__app {
  font-size: var(--bd-text-base);
  font-weight: 700;
  letter-spacing: -0.01em;
}

.brand__bank {
  color: rgb(255 255 255 / 68%);
  font-size: var(--bd-text-xs);
}

.app-nav {
  display: flex;
  align-self: stretch;
  gap: 0.25rem;
}

.app-nav__link {
  position: relative;
  display: flex;
  align-items: center;
  padding: 0 0.875rem;
  color: rgb(255 255 255 / 78%);
  font-weight: 550;
  text-decoration: none;
  transition: color 0.15s ease;
}

.app-nav__link:hover {
  color: #ffffff;
  text-decoration: none;
}

.app-nav__link.is-active {
  color: #ffffff;
}

.app-nav__link.is-active::after {
  content: '';
  position: absolute;
  inset: auto 0.875rem 0;
  height: 3px;
  background: #8fc1e6;
  border-radius: 3px 3px 0 0;
}

.app-header__end {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-left: auto;
}

.banker {
  display: flex;
  align-items: center;
  gap: 0.625rem;
}

.banker__avatar {
  display: grid;
  place-items: center;
  width: 2.125rem;
  height: 2.125rem;
  background: rgb(255 255 255 / 14%);
  border: 1px solid rgb(255 255 255 / 22%);
  border-radius: 50%;
  font-size: var(--bd-text-sm);
  font-weight: 650;
}

.banker__text {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
}

.banker__name {
  font-size: var(--bd-text-sm);
  font-weight: 600;
}

.banker__role {
  color: rgb(255 255 255 / 68%);
  font-size: var(--bd-text-xs);
}

@media (max-width: 860px) {
  .app-header__inner {
    gap: 1rem;
    padding: 0 1rem;
  }

  .brand__bank,
  .banker__role {
    display: none;
  }
}

@media (max-width: 560px) {
  .banker__text {
    display: none;
  }
}
</style>
