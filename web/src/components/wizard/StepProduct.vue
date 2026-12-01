<script setup lang="ts">
import { toTypedSchema } from '@vee-validate/zod'
import InputText from 'primevue/inputtext'
import { useForm } from 'vee-validate'
import { computed, watch } from 'vue'

import type { AccountType } from '@/api/types'
import FormField from '@/components/common/FormField.vue'
import type { OptionCard } from '@/components/common/optionCard'
import OptionCards from '@/components/common/OptionCards.vue'
import {
  CD_TERMS,
  defaultNickname,
  isCdTerm,
  MAX_NICKNAME_LENGTH,
  PRODUCT_LIST,
} from '@/domain/products'
import { useAccountWizardStore } from '@/stores/accountWizard'
import { formatCurrency } from '@/utils/format'
import { productSchema } from '@/validation/accountWizard'

import type { WizardStepHandle } from './wizardStep'

const wizard = useAccountWizardStore()

const { errors, defineField, validate, values } = useForm({
  validationSchema: toTypedSchema(productSchema),
  initialValues: { ...wizard.data.product },
})

const [productType] = defineField('productType')
const [termMonths] = defineField('termMonths')
const [nickname] = defineField('nickname')

// Every change is saved to the store straight away, so Back and Next never lose anything.
watch(values, (current) => wizard.updateStep('product', { ...current }), { deep: true })

const productOptions: OptionCard<AccountType>[] = PRODUCT_LIST.map((product) => ({
  value: product.type,
  label: product.label,
  description: `${product.tagline}. ${product.features.join('. ')}.`,
  meta: `Min. ${formatCurrency(product.minimumDeposit)}`,
  icon: product.icon,
}))

const termOptions: OptionCard<string>[] = CD_TERMS.map((term) => ({
  value: String(term),
  label: `${term} months`,
}))

// The term radio group works with strings; the form value is a number.
const termChoice = computed<string | null>({
  get: () =>
    termMonths.value === null || termMonths.value === undefined ? null : String(termMonths.value),
  set: (value) => {
    termMonths.value = value === null ? null : Number(value)
  },
})

// Preview the nickname the server will assign if this is left blank.
const nicknamePlaceholder = computed(() => {
  if (!productType.value) return 'Account nickname'
  if (productType.value === 'CD' && !isCdTerm(termMonths.value)) return 'Account nickname'
  return defaultNickname(productType.value, termMonths.value ?? null)
})

defineExpose<WizardStepHandle>({
  validate: async () => (await validate()).valid,
})
</script>

<template>
  <div class="form-stack">
    <OptionCards
      v-model="productType"
      legend="Product"
      name="product-type"
      :options="productOptions"
      :columns="3"
      :error="errors.productType"
    />

    <OptionCards
      v-if="productType === 'CD'"
      v-model="termChoice"
      legend="CD term"
      name="cd-term"
      :options="termOptions"
      :columns="3"
      :error="errors.termMonths"
    />

    <div class="form-grid">
      <FormField
        v-slot="{ describedBy, invalid }"
        label="Account nickname"
        input-id="account-nickname"
        optional
        :error="errors.nickname"
        help="Shown on the customer’s profile and statements. Leave blank to use the product name."
      >
        <InputText
          id="account-nickname"
          v-model="nickname"
          :maxlength="MAX_NICKNAME_LENGTH"
          :placeholder="nicknamePlaceholder"
          autocomplete="off"
          :invalid="invalid"
          :aria-describedby="describedBy"
          fluid
        />
      </FormField>
    </div>
  </div>
</template>
