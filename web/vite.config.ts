import { fileURLToPath, URL } from 'node:url'

import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
  build: {
    target: 'es2022',
    // PrimeVue's theme ships styles for every component in one preset, so that chunk is large
    // by design. It is split out below and cached independently of app code.
    chunkSizeWarningLimit: 750,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined
          if (/node_modules[\/](primevue|@primevue|@primeuix)[\/]/.test(id)) return 'primevue'
          if (/node_modules[\/](vue|@vue|vue-router|pinia)[\/]/.test(id)) return 'vue'
          if (/node_modules[\/](zod|vee-validate|@vee-validate)[\/]/.test(id)) return 'forms'
          return undefined
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.spec.ts'],
    setupFiles: ['src/test/setup.ts'],
    restoreMocks: true,
  },
})
