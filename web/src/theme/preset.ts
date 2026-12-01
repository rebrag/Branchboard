import { definePreset } from '@primeuix/themes'
import Aura from '@primeuix/themes/aura'

/**
 * One PrimeVue theme for the whole app: Aura with a "harbor blue" primary ramp. Light mode
 * only, on purpose. Branch Desk runs on shared in-branch devices where a single, predictable
 * look matters more than personal preference.
 */
export const HarborlinePreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '#f0f6fb',
      100: '#dce9f4',
      200: '#bcd5ea',
      300: '#8db8da',
      400: '#5a95c6',
      500: '#3777ae',
      600: '#285f92',
      700: '#1f4b76',
      800: '#1d4062',
      900: '#1c3652',
      950: '#122337',
    },
    colorScheme: {
      light: {
        primary: {
          color: '{primary.700}',
          contrastColor: '#ffffff',
          hoverColor: '{primary.800}',
          activeColor: '{primary.900}',
        },
        highlight: {
          background: '{primary.50}',
          focusBackground: '{primary.100}',
          color: '{primary.800}',
          focusColor: '{primary.900}',
        },
      },
    },
  },
})

export const primeVueTheme = {
  preset: HarborlinePreset,
  options: {
    // Dark mode only activates under this class, which the app never applies.
    darkModeSelector: '.branch-desk-dark',
  },
}
