import skipFormatting from '@vue/eslint-config-prettier/skip-formatting'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import pluginVue from 'eslint-plugin-vue'

export default defineConfigWithVueTs(
  {
    name: 'app/files-to-lint',
    files: ['**/*.{ts,mts,vue}'],
  },
  {
    name: 'app/files-to-ignore',
    ignores: ['**/dist/**', '**/coverage/**', '**/node_modules/**', 'public/mockServiceWorker.js'],
  },
  pluginVue.configs['flat/recommended'],
  vueTsConfigs.recommended,
  {
    name: 'app/rules',
    rules: {
      // API access belongs in src/api. Components and stores must go through the typed client.
      'no-restricted-globals': [
        'error',
        {
          name: 'fetch',
          message: 'Use the typed API client in src/api instead of calling fetch directly.',
        },
      ],
      'vue/multi-word-component-names': 'off',
    },
  },
  {
    name: 'app/fetch-allowed',
    files: ['src/api/http.ts', 'src/**/*.spec.ts', 'src/test/**'],
    rules: {
      'no-restricted-globals': 'off',
    },
  },
  skipFormatting,
)
