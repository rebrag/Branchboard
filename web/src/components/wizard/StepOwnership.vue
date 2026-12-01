<script setup lang="ts">
import { toTypedSchema } from '@vee-validate/zod'
import InputText from 'primevue/inputtext'
import Select from 'primevue/select'
import { useForm } from 'vee-validate'
import { computed, watch } from 'vue'

import type { Ownership } from '@/api/types'
import FormField from '@/components/common/FormField.vue'
import type { OptionCard } from '@/components/common/optionCard'
import OptionCards from '@/components/common/OptionCards.vue'
import { OWNER_RELATIONSHIP_LABELS, toOptions } from '@/domain/labels'
import { useAccountWizardStore } from '@/stores/accountWizard'
import { useCustomerProfileStore } from '@/stores/customerProfile'
import { fullName } from '@/utils/format'
import { MAX_JOINT_OWNER_NAME_LENGTH, ownershipSchema } from '@/validation/accountWizard'

import type { WizardStepHandle } from './wizardStep'

const wizard = useAccountWizardStore()
const profile = useCustomerProfileStore()

const { errors, defineField, validate, values } = useForm({
  validationSchema: toTypedSchema(ownershipSchema),
  initialValues: { ...wizard.data.ownership },
})

const [ownership] = defineField('ownership')
const [jointOwnerName] = defineField('jointOwnerName')
const [jointOwnerRelationship] = defineField('jointOwnerRelationship')

watch(values, (current) => wizard.updateStep('ownership', { ...current }), { deep: true })

const customerName = computed(() =>
  profile.customer ? fullName(profile.customer) : 'the customer',
)

const ownershipOptions = computed<OptionCard<Ownership>[]>(() => [
  {
    value: 'Individual',
    label: 'Individual',
    description: `${customerName.value} is the sole owner.`,
    icon: 'pi pi-user',
  },
  {
    value: 'Joint',
    label: 'Joint',
    description: `${customerName.value} and a second owner share the account with equal rights.`,
    icon: 'pi pi-users',
  },
])

const relationshipOptions = toOptions(OWNER_RELATIONSHIP_LABELS)

defineExpose<WizardStepHandle>({
  validate: async () => (await validate()).valid,
})
</script>

<template>
  <div class="form-stack">
    <OptionCards
      v-model="ownership"
      legend="Who will own this account?"
      name="ownership"
      :options="ownershipOptions"
      :error="errors.ownership"
    />

    <fieldset v-if="ownership === 'Joint'" class="joint-owner">
      <legend class="joint-owner__legend">Second owner</legend>
      <div class="form-grid">
        <FormField
          v-slot="{ describedBy, invalid }"
          label="Full legal name"
          input-id="joint-owner-name"
          :error="errors.jointOwnerName"
        >
          <InputText
            id="joint-owner-name"
            v-model="jointOwnerName"
            :maxlength="MAX_JOINT_OWNER_NAME_LENGTH"
            autocomplete="off"
            :invalid="invalid"
            :aria-describedby="describedBy"
            fluid
          />
        </FormField>

        <FormField
          v-slot="{ describedBy, invalid, labelId }"
          :label="`Relationship to ${customerName}`"
          input-id="joint-owner-relationship"
          :error="errors.jointOwnerRelationship"
        >
          <Select
            v-model="jointOwnerRelationship"
            :options="relationshipOptions"
            option-label="label"
            option-value="value"
            placeholder="Select a relationship"
            label-id="joint-owner-relationship"
            :aria-labelledby="labelId"
            :invalid="invalid"
            :pt="{ label: { 'aria-describedby': describedBy } }"
            fluid
          />
        </FormField>
      </div>
      <p class="joint-owner__note">
        The second owner must be present with their own ID. Their identity check is recorded
        separately and is outside the scope of this demo.
      </p>
    </fieldset>
  </div>
</template>

<style scoped>
.joint-owner {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1.25rem;
  background: var(--bd-surface-subtle);
  border: 1px solid var(--bd-border);
  border-radius: var(--bd-radius);
}

.joint-owner__legend {
  float: left;
  width: 100%;
  padding: 0;
  font-weight: 650;
}

.joint-owner__note {
  color: var(--bd-text-muted);
  font-size: var(--bd-text-sm);
}
</style>
