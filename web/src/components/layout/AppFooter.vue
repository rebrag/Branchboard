<script setup lang="ts">
import { useConfirm } from 'primevue/useconfirm'
import { useToast } from 'primevue/usetoast'
import { useRouter } from 'vue-router'

import { appConfig } from '@/config'
import { useDemoStore } from '@/stores/demo'
import { getErrorMessage } from '@/utils/errors'

const demo = useDemoStore()
const confirm = useConfirm()
const toast = useToast()
const router = useRouter()

function confirmReset() {
  confirm.require({
    header: 'Reset demo data?',
    message:
      'This restores the original 25 fictional customers and discards every account, interaction and follow-up added since.',
    icon: 'pi pi-refresh',
    rejectProps: { label: 'Cancel', severity: 'secondary', outlined: true },
    acceptProps: { label: 'Reset data' },
    accept: resetDemoData,
  })
}

async function resetDemoData() {
  try {
    await demo.reset()
    await router.push('/')
    toast.add({
      severity: 'success',
      summary: 'Demo data reset',
      detail: 'The original seed data has been restored.',
      life: 4000,
    })
  } catch (error) {
    toast.add({
      severity: 'error',
      summary: 'Reset failed',
      detail: getErrorMessage(error),
      life: 6000,
    })
  }
}
</script>

<template>
  <footer class="app-footer">
    <div class="app-footer__inner">
      <p>
        {{ appConfig.bankName }} is a fictional bank. Every customer, account and balance in
        {{ appConfig.appName }} is made-up demo data.
      </p>
      <p class="app-footer__reset">
        Demo data —
        <button type="button" class="link-button" :disabled="demo.resetting" @click="confirmReset">
          {{ demo.resetting ? 'resetting…' : 'reset' }}
        </button>
      </p>
    </div>
  </footer>
</template>

<style scoped>
.app-footer {
  border-top: 1px solid var(--bd-border);
  background: var(--bd-surface);
  color: var(--bd-text-muted);
  font-size: var(--bd-text-sm);
}

.app-footer__inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 2rem;
  max-width: var(--bd-content-width);
  margin: 0 auto;
  padding: 1rem 1.5rem;
}

.app-footer__reset {
  white-space: nowrap;
}

.link-button {
  padding: 0;
  background: none;
  border: 0;
  color: var(--bd-primary);
  font: inherit;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
}

.link-button:hover:not(:disabled) {
  color: var(--bd-primary-hover);
}

.link-button:disabled {
  color: var(--bd-text-muted);
  text-decoration: none;
  cursor: progress;
}

@media (max-width: 720px) {
  .app-footer__inner {
    padding: 1rem;
  }
}
</style>
