<script setup lang="ts">
import { toTypedSchema } from '@vee-validate/zod'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import { useForm } from 'vee-validate'
import { watch } from 'vue'

import CheckField from '@/components/common/CheckField.vue'
import FormField from '@/components/common/FormField.vue'
import { ID_TYPE_LABELS, toOptions } from '@/domain/labels'
import { useAccountWizardStore } from '@/stores/accountWizard'
import { identitySchema } from '@/validation/accountWizard'

import type { WizardStepHandle } from './wizardStep'

const wizard = useAccountWizardStore()

const { errors, defineField, validate, values } = useForm({
  validationSchema: toTypedSchema(identitySchema),
  initialValues: { ...wizard.data.identity },
})

const [governmentIdVerified] = defineField('governmentIdVerified')
const [addressVerified] = defineField('addressVerified')
const [ofacCheckPassed] = defineField('ofacCheckPassed')
const [idType] = defineField('idType')
const [idLast4] = defineField('idLast4')

watch(values, (current) => wizard.updateStep('identity', { ...current }), { deep: true })

const idTypeOptions = toOptions(ID_TYPE_LABELS)

defineExpose<WizardStepHandle>({
  validate: async () => (await validate()).valid,
})
</script>

<template>
  <div class="form-stack">
    <div class="form-grid">
      <FormField
        v-slot="{ describedBy, invalid, labelId }"
        label="ID type"
        input-id="id-type"
        :error="errors.idType"
      >
        <Select
          v-model="idType"
          :options="idTypeOptions"
          option-label="label"
          option-value="value"
          placeholder="Select the ID presented"
          label-id="id-type"
          :aria-labelledby="labelId"
          :invalid="invalid"
          :pt="{ label: { 'aria-describedby': describedBy } }"
          fluid
        />
      </FormField>

      <FormField
        v-slot="{ describedBy, invalid }"
        label="Last 4 of ID number"
        input-id="id-last4"
        :error="errors.idLast4"
        help="Only the last four characters. Never enter the full ID number."
      >
        <InputText
          id="id-last4"
          v-model="idLast4"
          maxlength="4"
          autocomplete="off"
          autocapitalize="characters"
          spellcheck="false"
          class="id-last4"
          :invalid="invalid"
          :aria-describedby="describedBy"
        />
      </FormField>
    </div>

    <fieldset class="checklist">
      <legend class="checklist__legend">Confirm each check before continuing</legend>
      <CheckField
        v-model="governmentIdVerified"
        input-id="check-government-id"
        label="Government-issued photo ID verified"
        description="The ID is unexpired, and the photo and name match the customer in front of you."
        :error="errors.governmentIdVerified"
      />
      <CheckField
        v-model="addressVerified"
        input-id="check-address"
        label="Address verified"
        description="The customer’s current residential address matches the ID or a recent proof of address."
        :error="errors.addressVerified"
      />
      <CheckField
        v-model="ofacCheckPassed"
        input-id="check-ofac"
        label="OFAC check passed"
        description="Sanctions screening returned no match. Simulated in this demo: no real screening is performed."
        :error="errors.ofacCheckPassed"
      />
    </fieldset>
  </div>
</template>

<style scoped>
.checklist {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.checklist__legend {
  margin-bottom: 0.5rem;
  padding: 0;
  font-size: var(--bd-text-sm);
  font-weight: 600;
}

.id-last4 {
  width: 7rem;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.15em;
  text-transform: uppercase;
}
</style>
