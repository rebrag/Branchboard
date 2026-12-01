import 'primeicons/primeicons.css'
import './assets/main.css'

import { createPinia } from 'pinia'
import PrimeVue from 'primevue/config'
import ConfirmationService from 'primevue/confirmationservice'
import ToastService from 'primevue/toastservice'
import { createApp } from 'vue'

import App from './App.vue'
import { appConfig } from './config'
import { router } from './router'
import { primeVueTheme } from './theme/preset'

/**
 * With VITE_USE_MOCKS=true, start the mock service worker before the app mounts so the very
 * first API call is already intercepted. The mock layer is a separate chunk and is never
 * downloaded when mocks are off.
 */
async function enableMocking(): Promise<void> {
  if (!appConfig.useMocks) return

  const { worker } = await import('./mocks/browser')
  await worker.start({
    onUnhandledRequest: 'bypass',
    serviceWorker: { url: '/mockServiceWorker.js' },
    quiet: true,
  })
}

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.use(PrimeVue, { theme: primeVueTheme })
app.use(ToastService)
app.use(ConfirmationService)

enableMocking()
  .catch((error: unknown) => {
    console.error('Mock API failed to start. Requests will go to the network.', error)
  })
  .finally(() => {
    app.mount('#app')
  })
