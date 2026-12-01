import { setupWorker } from 'msw/browser'

import { handlers } from './handlers'

/**
 * The mock service worker. Started from main.ts only when VITE_USE_MOCKS=true; this module
 * is loaded with a dynamic import, so none of it ships in the main bundle.
 */
export const worker = setupWorker(...handlers)
