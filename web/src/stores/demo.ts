import { defineStore } from 'pinia'

import { demoApi } from '@/api/demo'

import { useAccountWizardStore } from './accountWizard'
import { useCustomerProfileStore } from './customerProfile'
import { useCustomersStore } from './customers'
import { useDashboardStore } from './dashboard'

export const useDemoStore = defineStore('demo', {
  state: () => ({
    resetting: false,
    /** Bumped after every reset. The router view is keyed on it, so the open screen reloads. */
    dataVersion: 0,
  }),

  actions: {
    /** Asks the API to wipe and reseed, then drops everything cached in the browser. */
    async reset(): Promise<void> {
      if (this.resetting) return
      this.resetting = true

      try {
        await demoApi.reset()

        useDashboardStore().$reset()
        useCustomersStore().$reset()
        useCustomerProfileStore().clear()
        useAccountWizardStore().reset()

        this.dataVersion += 1
      } finally {
        this.resetting = false
      }
    },
  },
})
