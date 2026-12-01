<script setup lang="ts">
import { toTypedSchema } from '@vee-validate/zod'
import InputNumber, { type InputNumberInputEvent } from 'primevue/inputnumber'
import Select from 'primevue/select'
import { useForm } from 'vee-validate'
import { computed, watch } from 'vue'

import type { FundingSource } from '@/api/types'
import FormField from '@/components/common/FormField.vue'
import type { OptionCard } from '@/components/common/optionCard'
import OptionCards from '@/components/common/OptionCards.vue'
import { describeAccountType } from '@/domain/labels'
import { MAX_OPENING_DEPOSIT, minimumDeposit, PRODUCTS } from '@/domain/products'
import { useAccountWizardStore } from '@/stores/accountWizard'
import { formatCurrency, formatMaskedNumber } from '@/utils/format'
import { createFundingSchema } from '@/validation/accountWizard'

import type { WizardStepHandle } from './wizardStep'

const wizard = useAccountWizardStore()

const productType = computed(() => wizard.data.product.productType)

// The rules depend on the chosen product and the customer's balances, so the schema is reactive.
const schema = computed(() =>
  toTypedSchema(
    createFundingSchema({
      productType: productType.value,
      fundingAccounts: wizard.fundingAccounts,
    }),
  ),
)

const { errors, defineField, validate, values } = useForm({
  validationSchema: schema,
  initialValues: { ...wizard.data.funding },
})

const [openingDeposit] = defineField('openingDeposit')
const [fundingSource] = defineField('fundingSource')
const [fundingAccountId] = defineField('fundingAccountId')

watch(values, (current) => wizard.updateStep('funding', { ...current }), { deep: true })

const hasFundingAccounts = computed(() => wizard.fundingAccounts.length > 0)

const depositHelp = computed(() => {
  if (!productType.value) return 'Choose a product first to see its minimum opening deposit.'
  return `Minimum for ${PRODUCTS[productType.value].label}: ${formatCurrency(minimumDeposit(productType.value))}.`
})

const sourceOptions = computed<OptionCard<FundingSource>[]>(() => [
  {
    value: 'Cash',
    label: 'Cash',
    description: 'The customer is depositing cash at the branch.',
    icon: 'pi pi-money-bill',
  },
  {
    value: 'Transfer',
    label: 'Transfer from existing account',
    description: hasFundingAccounts.value
      ? 'Move the deposit from one of the customer’s Harborline accounts.'
      : 'Not available: the customer has no active checking or savings account.',
    icon: 'pi pi-arrow-right-arrow-left',
    disabled: !hasFundingAccounts.value,
  },
])

interface AccountOption {
  value: number
  label: string
  detail: string
}

const accountOptions = computed<AccountOption[]>(() =>
  wizard.fundingAccounts.map((account) => ({
    value: account.id,
    label: `${account.nickname} (${formatMaskedNumber(account.maskedNumber)})`,
    detail: `${describeAccountType(account.type, null)} · ${formatCurrency(account.balance)} available`,
  })),
)

const selectedAccount = computed(() =>
  wizard.fundingAccounts.find((account) => account.id === fundingAccountId.value),
)

const balanceAfterTransfer = computed(() => {
  if (!selectedAccount.value || typeof openingDeposit.value !== 'number') return null
  return selectedAccount.value.balance - openingDeposit.value
})

// InputNumber only commits its model on blur. Mirroring `input` keeps validation and the
// store current while the banker is still typing.
function onDepositInput(event: InputNumberInputEvent) {
  openingDeposit.value = typeof event.value === 'number' ? event.value : null
}

defineExpose<WizardStepHandle>({
  validate: async () => (await validate()).valid,
})
</script>

<template>
  <div class="form-stack">
    <div class="form-grid">
      <FormField
        v-slot="{ describedBy, invalid }"
        label="Opening deposit"
        input-id="opening-deposit"
        :error="errors.openingDeposit"
        :help="depositHelp"
      >
        <InputNumber
          v-model="openingDeposit"
          input-id="opening-deposit"
          mode="currency"
          currency="USD"
          locale="en-US"
          :min="0"
          :max="MAX_OPENING_DEPOSIT * 10"
          placeholder="$0.00"
          :invalid="invalid"
          :pt="{ pcInputText: { root: { 'aria-describedby': describedBy, inputmode: 'decimal' } } }"
          fluid
          @input="onDepositInput"
        />
      </FormField>
    </div>

    <OptionCards
      v-model="fundingSource"
      legend="Funding source"
      name="funding-source"
      :options="sourceOptions"
      :error="errors.fundingSource"
    />

    <div v-if="fundingSource === 'Transfer'" class="form-grid">
      <FormField
        v-slot="{ describedBy, invalid, labelId }"
        label="Transfer from"
        input-id="funding-account"
        :error="errors.fundingAccountId"
        :help="
          balanceAfterTransfer !== null && balanceAfterTransfer >= 0 && selectedAccount
            ? `${selectedAccount.nickname} will have ${formatCurrency(balanceAfterTransfer)} after the transfer.`
            : undefined
        "
      >
        <Select
          v-model="fundingAccountId"
          :options="accountOptions"
          option-label="label"
          option-value="value"
          placeholder="Select an account"
          label-id="funding-account"
          :aria-labelledby="labelId"
          :invalid="invalid"
          :pt="{ label: { 'aria-describedby': describedBy } }"
          fluid
        >
          <template #option="{ option }: { option: AccountOption }">
            <div class="account-option">
              <span class="account-option__label">{{ option.label }}</span>
              <span class="account-option__detail">{{ option.detail }}</span>
            </div>
          </template>
        </Select>
      </FormField>
    </div>
  </div>
</template>

<style scoped>
.account-option {
  display: flex;
  flex-direction: column;
  line-height: 1.35;
}

.account-option__label {
  font-weight: 600;
}

.account-option__detail {
  color: var(--bd-text-muted);
  font-size: var(--bd-text-sm);
  font-variant-numeric: tabular-nums;
}
</style>
