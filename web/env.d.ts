/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Origin of the Branch Desk API, for example https://branch-desk-api.azurewebsites.net */
  readonly VITE_API_BASE_URL?: string
  /** "true" serves all API calls from an in-browser mock layer (MSW) instead of the real API. */
  readonly VITE_USE_MOCKS?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
