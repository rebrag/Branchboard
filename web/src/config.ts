/**
 * Runtime configuration, resolved once from Vite's build-time environment.
 * See .env.example for what each variable does.
 */
const useMocks = import.meta.env.VITE_USE_MOCKS === 'true'
const configuredBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')

export const appConfig = {
  appName: 'Branch Desk',
  bankName: 'Harborline Bank',

  /** True when every API call is answered by the in-browser mock layer. */
  useMocks,

  /**
   * Origin the API client calls. In mock mode requests stay same-origin so the mock service
   * worker can intercept them.
   */
  apiBaseUrl: useMocks ? '' : configuredBaseUrl,

  /**
   * The signed-in banker. Hardcoded on purpose: this demo has no authentication. In a real
   * deployment this would come from Entra ID claims.
   */
  banker: {
    name: 'Jordan Lee',
    firstName: 'Jordan',
    initials: 'JL',
    title: 'Personal Banker',
    branch: 'Downtown Branch',
  },
} as const
