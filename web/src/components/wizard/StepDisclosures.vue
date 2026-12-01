<script setup lang="ts">
import { toTypedSchema } from '@vee-validate/zod'
import { useForm } from 'vee-validate'
import { watch } from 'vue'

import CheckField from '@/components/common/CheckField.vue'
import { useAccountWizardStore } from '@/stores/accountWizard'
import { disclosuresSchema } from '@/validation/accountWizard'

import { DISCLOSURES } from './disclosures'
import type { WizardStepHandle } from './wizardStep'

const wizard = useAccountWizardStore()

const { errors, defineField, validate, values } = useForm({
  validationSchema: toTypedSchema(disclosuresSchema),
  initialValues: { ...wizard.data.disclosures },
})

const [accountAgreement] = defineField('accountAgreement')
const [feeSchedule] = defineField('feeSchedule')
const [privacyNotice] = defineField('privacyNotice')

const models = { accountAgreement, feeSchedule, privacyNotice }

watch(values, (current) => wizard.updateStep('disclosures', { ...current }), { deep: true })

defineExpose<WizardStepHandle>({
  validate: async () => (await validate()).valid,
})
</script>

<template>
  <div class="form-stack">
    <!-- Focusable so keyboard users can scroll the text with the arrow keys. -->
    <div class="disclosure-text" role="region" aria-label="Disclosure text" tabindex="0">
      <p class="disclosure-text__notice">
        <i class="pi pi-info-circle" aria-hidden="true" />
        Sample text for a fictional bank. Not legal language.
      </p>
      <section v-for="disclosure in DISCLOSURES" :key="disclosure.field">
        <h3>{{ disclosure.title }}</h3>
        <p v-for="(paragraph, index) in disclosure.paragraphs" :key="index">{{ paragraph }}</p>
      </section>
    </div>

    <fieldset class="acknowledgments">
      <legend class="acknowledgments__legend">
        Review each disclosure with the customer, then record their acknowledgment
      </legend>
      <CheckField
        v-for="disclosure in DISCLOSURES"
        :key="disclosure.field"
        v-model="models[disclosure.field].value"
        :input-id="`ack-${disclosure.field}`"
        :label="disclosure.title"
        :description="disclosure.acknowledgment"
        :error="errors[disclosure.field]"
      />
    </fieldset>
  </div>
</template>

<style scoped>
.disclosure-text {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  max-height: 18rem;
  padding: 1.25rem;
  overflow-y: auto;
  background: var(--bd-surface-subtle);
  border: 1px solid var(--bd-border-strong);
  border-radius: var(--bd-radius);
  font-size: var(--bd-text-sm);
  line-height: 1.6;
}

.disclosure-text:focus-visible {
  box-shadow: var(--bd-focus-ring);
  border-radius: var(--bd-radius);
}

.disclosure-text__notice {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: var(--bd-warn);
  font-weight: 600;
}

.disclosure-text section {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.disclosure-text h3 {
  font-size: var(--bd-text-base);
}

.acknowledgments {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.acknowledgments__legend {
  margin-bottom: 0.5rem;
  padding: 0;
  font-size: var(--bd-text-sm);
  font-weight: 600;
}
</style>
