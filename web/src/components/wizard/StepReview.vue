<script setup lang="ts">
import Button from 'primevue/button'
import Message from 'primevue/message'
import { computed } from 'vue'

import {
  FUNDING_SOURCE_LABELS,
  ID_TYPE_LABELS,
  OWNER_RELATIONSHIP_LABELS,
  OWNERSHIP_LABELS,
} from '@/domain/labels'
import { defaultNickname, PRODUCTS } from '@/domain/products'
import { useAccountWizardStore } from '@/stores/accountWizard'
import { formatCurrency, formatMaskedNumber, formatTerm } from '@/utils/format'
import { STEP_LABELS, type DataStepId } from '@/validation/accountWizard'

import { DISCLOSURES } from './disclosures'
import type { WizardStepHandle } from './wizardStep'

const wizard = useAccountWizardStore()

const NOT_PROVIDED = 'Not provided'

interface ReviewRow {
  label: string
  value: string
}

interface ReviewSection {
  step: DataStepId
  title: string
  rows: ReviewRow[]
  /** Problems to fix before submitting: client-side rules first, then anything the server said. */
  problems: string[]
}

function yesNo(value: boolean): string {
  return value ? 'Confirmed' : 'Not confirmed'
}

const sections = computed<ReviewSection[]>(() => {
  const { product, identity, ownership, disclosures, funding } = wizard.data
  const validation = wizard.validation.steps
  const serverErrors = wizard.serverErrorsByStep

  const problemsFor = (step: DataStepId) => [
    ...Object.values(validation[step].errors),
    ...(serverErrors[step] ?? []),
  ]

  const productRows: ReviewRow[] = [
    {
      label: 'Product',
      value: product.productType ? PRODUCTS[product.productType].label : NOT_PROVIDED,
    },
  ]
  if (product.productType === 'CD') {
    productRows.push({
      label: 'Term',
      value: product.termMonths ? formatTerm(product.termMonths) : NOT_PROVIDED,
    })
  }
  productRows.push({
    label: 'Nickname',
    value:
      product.nickname.trim() ||
      (product.productType
        ? `${defaultNickname(product.productType, product.termMonths)} (default)`
        : NOT_PROVIDED),
  })

  const ownershipRows: ReviewRow[] = [
    {
      label: 'Ownership',
      value: ownership.ownership ? OWNERSHIP_LABELS[ownership.ownership] : NOT_PROVIDED,
    },
  ]
  if (ownership.ownership === 'Joint') {
    ownershipRows.push(
      { label: 'Second owner', value: ownership.jointOwnerName.trim() || NOT_PROVIDED },
      {
        label: 'Relationship',
        value: ownership.jointOwnerRelationship
          ? OWNER_RELATIONSHIP_LABELS[ownership.jointOwnerRelationship]
          : NOT_PROVIDED,
      },
    )
  }

  const fundingRows: ReviewRow[] = [
    {
      label: 'Opening deposit',
      value:
        funding.openingDeposit === null ? NOT_PROVIDED : formatCurrency(funding.openingDeposit),
    },
    { label: 'Funding source', value: FUNDING_SOURCE_LABELS[funding.fundingSource] },
  ]
  if (funding.fundingSource === 'Transfer') {
    const account = wizard.fundingAccounts.find((option) => option.id === funding.fundingAccountId)
    fundingRows.push({
      label: 'Transfer from',
      value: account
        ? `${account.nickname} (${formatMaskedNumber(account.maskedNumber)})`
        : NOT_PROVIDED,
    })
  }

  return [
    {
      step: 'product',
      title: STEP_LABELS.product,
      rows: productRows,
      problems: problemsFor('product'),
    },
    {
      step: 'identity',
      title: STEP_LABELS.identity,
      rows: [
        {
          label: 'ID type',
          value: identity.idType ? ID_TYPE_LABELS[identity.idType] : NOT_PROVIDED,
        },
        {
          label: 'ID number',
          value: identity.idLast4.trim()
            ? `Ending in ${identity.idLast4.trim().toUpperCase()}`
            : NOT_PROVIDED,
        },
        { label: 'Government ID verified', value: yesNo(identity.governmentIdVerified) },
        { label: 'Address verified', value: yesNo(identity.addressVerified) },
        { label: 'OFAC check passed', value: yesNo(identity.ofacCheckPassed) },
      ],
      problems: problemsFor('identity'),
    },
    {
      step: 'ownership',
      title: STEP_LABELS.ownership,
      rows: ownershipRows,
      problems: problemsFor('ownership'),
    },
    {
      step: 'disclosures',
      title: STEP_LABELS.disclosures,
      rows: DISCLOSURES.map((disclosure) => ({
        label: disclosure.title,
        value: disclosures[disclosure.field] ? 'Acknowledged' : 'Not acknowledged',
      })),
      problems: problemsFor('disclosures'),
    },
    {
      step: 'funding',
      title: STEP_LABELS.funding,
      rows: fundingRows,
      problems: problemsFor('funding'),
    },
  ]
})

const otherServerErrors = computed(() => wizard.serverErrorsByStep.other ?? [])

// Nothing to validate here: the shell checks `wizard.canSubmit` before submitting.
defineExpose<WizardStepHandle>({
  validate: async () => true,
})
</script>

<template>
  <div class="form-stack">
    <Message v-if="wizard.submitError" severity="error" :closable="false">
      <p class="review__error-title">{{ wizard.submitError }}</p>
      <ul v-if="otherServerErrors.length > 0" class="review__error-list">
        <li v-for="message in otherServerErrors" :key="message">{{ message }}</li>
      </ul>
    </Message>

    <Message v-else-if="!wizard.canSubmit" severity="warn" :closable="false">
      Some steps still need attention. Use the Edit links below to fix them before opening the
      account.
    </Message>

    <div class="review">
      <section
        v-for="section in sections"
        :key="section.step"
        class="review__section"
        :class="{ 'review__section--problem': section.problems.length > 0 }"
        :aria-labelledby="`review-${section.step}`"
      >
        <header class="review__header">
          <h3 :id="`review-${section.step}`">{{ section.title }}</h3>
          <Button
            label="Edit"
            icon="pi pi-pencil"
            size="small"
            severity="secondary"
            text
            :aria-label="`Edit ${section.title}`"
            @click="wizard.goTo(section.step)"
          />
        </header>

        <dl class="review__rows">
          <div v-for="row in section.rows" :key="row.label" class="review__row">
            <dt>{{ row.label }}</dt>
            <dd>{{ row.value }}</dd>
          </div>
        </dl>

        <ul v-if="section.problems.length > 0" class="review__problems">
          <li v-for="problem in section.problems" :key="problem" class="field__error">
            <i class="pi pi-exclamation-circle" aria-hidden="true" />
            <span>{{ problem }}</span>
          </li>
        </ul>
      </section>
    </div>

    <p class="review__attestation">
      By selecting <strong>Open account</strong> you confirm the customer is present, the details
      above are accurate, and the required disclosures were provided.
    </p>
  </div>
</template>

<style scoped>
.review {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.review__section {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1rem 1.25rem 1.25rem;
  border: 1px solid var(--bd-border);
  border-radius: var(--bd-radius);
}

.review__section--problem {
  border-color: var(--bd-danger-border);
  background: var(--bd-danger-tint);
}

.review__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.review__rows {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.review__row {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  font-size: var(--bd-text-sm);
}

.review__row dt {
  color: var(--bd-text-muted);
}

.review__row dd {
  font-weight: 600;
  text-align: right;
  overflow-wrap: anywhere;
}

.review__problems {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.review__error-title {
  font-weight: 600;
}

.review__error-list {
  margin-top: 0.25rem;
  padding-left: 1.25rem;
  list-style: disc;
}

.review__attestation {
  color: var(--bd-text-muted);
  font-size: var(--bd-text-sm);
}

@media (max-width: 860px) {
  .review {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
