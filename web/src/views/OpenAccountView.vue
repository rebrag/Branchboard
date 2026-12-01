<script setup lang="ts">
import Button from 'primevue/button'
import Message from 'primevue/message'
import { useConfirm } from 'primevue/useconfirm'
import { computed, nextTick, onMounted, ref, watch, type Component } from 'vue'
import { RouterLink, useRouter } from 'vue-router'

import EmptyState from '@/components/common/EmptyState.vue'
import ErrorState from '@/components/common/ErrorState.vue'
import LoadingState from '@/components/common/LoadingState.vue'
import SectionCard from '@/components/common/SectionCard.vue'
import StepDisclosures from '@/components/wizard/StepDisclosures.vue'
import StepFunding from '@/components/wizard/StepFunding.vue'
import StepIdentity from '@/components/wizard/StepIdentity.vue'
import StepOwnership from '@/components/wizard/StepOwnership.vue'
import StepProduct from '@/components/wizard/StepProduct.vue'
import StepReview from '@/components/wizard/StepReview.vue'
import WizardConfirmation from '@/components/wizard/WizardConfirmation.vue'
import WizardProgress from '@/components/wizard/WizardProgress.vue'
import type { WizardStepHandle } from '@/components/wizard/wizardStep'
import { SEGMENT_LABELS } from '@/domain/labels'
import { useAccountWizardStore } from '@/stores/accountWizard'
import { useCustomerProfileStore } from '@/stores/customerProfile'
import { fullName } from '@/utils/format'
import { STEP_LABELS, WIZARD_STEPS, type WizardStepId } from '@/validation/accountWizard'

const props = defineProps<{ customerId: number }>()

const profile = useCustomerProfileStore()
const wizard = useAccountWizardStore()
const confirm = useConfirm()
const router = useRouter()

const STEP_COMPONENTS: Record<WizardStepId, Component> = {
  product: StepProduct,
  identity: StepIdentity,
  ownership: StepOwnership,
  disclosures: StepDisclosures,
  funding: StepFunding,
  review: StepReview,
}

const STEP_DESCRIPTIONS: Record<WizardStepId, string> = {
  product: 'Choose the account the customer wants to open.',
  identity: 'Record the identity checks you completed with the customer in the branch.',
  ownership: 'Confirm who will own the account.',
  disclosures: 'Walk the customer through the required disclosures.',
  funding: 'Enter the opening deposit and where it is coming from.',
  review: 'Check everything with the customer before opening the account.',
}

const stepRef = ref<WizardStepHandle | null>(null)
const stepHeading = ref<HTMLElement | null>(null)
const stepBody = ref<HTMLElement | null>(null)
const showStepError = ref(false)

const customer = computed(() =>
  profile.customer?.id === props.customerId ? profile.customer : null,
)
const customerName = computed(() => (customer.value ? fullName(customer.value) : ''))
const profileRoute = computed(() => ({ name: 'customer', params: { id: props.customerId } }))

const isSubmitted = computed(() => wizard.submitStatus === 'success' && wizard.result !== null)
const isSubmitting = computed(() => wizard.submitStatus === 'submitting')

const nextLabel = computed(() => {
  if (wizard.returnToReview) return 'Save and return to review'
  const nextStep = WIZARD_STEPS[wizard.currentStepIndex + 1]
  return nextStep ? `Next: ${STEP_LABELS[nextStep]}` : 'Next'
})

// Each time the step changes, clear the step-level error and move focus to the new heading,
// so keyboard and screen-reader users are told where they are.
watch(
  () => wizard.currentStep,
  async () => {
    showStepError.value = false
    await nextTick()
    stepHeading.value?.focus()
    window.scrollTo({ top: 0 })
  },
)

// Once the banker has fixed everything on the step, the "complete the fields" banner goes away.
watch(
  () => wizard.currentStep !== 'review' && wizard.isStepValid(wizard.currentStep),
  (isValid) => {
    if (isValid) showStepError.value = false
  },
)

async function focusFirstInvalidField() {
  await nextTick()
  const target = stepBody.value?.querySelector<HTMLElement>(
    '[aria-invalid="true"] input, input[aria-invalid="true"], [aria-invalid="true"][tabindex], textarea[aria-invalid="true"]',
  )
  target?.focus()
}

/**
 * Commits an edit that is still in progress. The currency input only parses what was typed
 * when it loses focus, and pressing Enter (notably on a tablet's on-screen keyboard) submits
 * the form without ever blurring it.
 */
async function commitActiveField() {
  const active = document.activeElement
  if (active instanceof HTMLInputElement && stepBody.value?.contains(active)) {
    active.blur()
    await nextTick()
  }
}

async function onNext() {
  if (wizard.isReviewStep) {
    await wizard.submit()
    return
  }

  await commitActiveField()

  const stepIsValid = (await stepRef.value?.validate()) ?? true
  if (!stepIsValid || !wizard.next()) {
    showStepError.value = true
    await focusFirstInvalidField()
  }
}

function onCancel() {
  confirm.require({
    header: 'Discard this application?',
    message: 'Everything entered so far will be cleared. No account will be opened.',
    icon: 'pi pi-exclamation-triangle',
    rejectProps: { label: 'Keep editing', severity: 'secondary', outlined: true },
    acceptProps: { label: 'Discard', severity: 'danger' },
    accept: () => {
      wizard.reset()
      void router.push(profileRoute.value)
    },
  })
}

function openAnother() {
  wizard.reset()
  wizard.start(props.customerId)
}

onMounted(() => {
  wizard.start(props.customerId)
  // Always refresh the profile: balances decide which accounts can fund a transfer.
  void profile.load(props.customerId)
})
</script>

<template>
  <div class="page">
    <nav aria-label="Breadcrumb">
      <ol class="breadcrumb">
        <li><RouterLink to="/customers">Customers</RouterLink></li>
        <li>
          <RouterLink :to="profileRoute">{{ customerName || 'Customer profile' }}</RouterLink>
        </li>
        <li aria-current="page">Open account</li>
      </ol>
    </nav>

    <SectionCard v-if="!customer && profile.status !== 'error'" title="Open a new account">
      <LoadingState label="Loading customer" :rows="3" />
    </SectionCard>

    <template v-else-if="!customer">
      <EmptyState
        v-if="profile.notFound"
        title="Customer not found"
        message="An account can only be opened for an existing customer."
        icon="pi pi-user-minus"
      >
        <Button
          as="router-link"
          to="/customers"
          label="Back to customers"
          icon="pi pi-arrow-left"
        />
      </EmptyState>
      <ErrorState
        v-else
        title="We couldn’t load this customer"
        :message="profile.error ?? ''"
        @retry="profile.load(customerId)"
      />
    </template>

    <template v-else>
      <header class="page-header">
        <div class="page-header__text">
          <h1>Open a new account</h1>
          <p class="page-header__sub">
            For {{ customerName }} · {{ SEGMENT_LABELS[customer.segment] }} customer
          </p>
        </div>
      </header>

      <WizardConfirmation
        v-if="isSubmitted && wizard.result"
        :result="wizard.result"
        :customer-id="customerId"
        :customer-name="customerName"
        @open-another="openAnother"
      />

      <template v-else>
        <WizardProgress />

        <form class="wizard" novalidate @submit.prevent="onNext">
          <header class="wizard__header">
            <p class="eyebrow">
              Step {{ wizard.currentStepIndex + 1 }} of {{ WIZARD_STEPS.length }}
            </p>
            <h2 ref="stepHeading" tabindex="-1">{{ STEP_LABELS[wizard.currentStep] }}</h2>
            <p class="muted">{{ STEP_DESCRIPTIONS[wizard.currentStep] }}</p>
          </header>

          <div ref="stepBody" class="wizard__body">
            <Message v-if="showStepError" severity="error" :closable="false" class="wizard__error">
              Complete the highlighted fields to continue.
            </Message>

            <component
              :is="STEP_COMPONENTS[wizard.currentStep]"
              ref="stepRef"
              :key="wizard.currentStep"
            />
          </div>

          <footer class="wizard__footer">
            <Button
              type="button"
              label="Cancel"
              severity="secondary"
              text
              :disabled="isSubmitting"
              @click="onCancel"
            />
            <div class="wizard__nav">
              <Button
                v-if="!wizard.isFirstStep"
                type="button"
                label="Back"
                icon="pi pi-arrow-left"
                severity="secondary"
                outlined
                :disabled="isSubmitting"
                @click="wizard.back()"
              />
              <Button
                v-if="wizard.isReviewStep"
                type="submit"
                label="Open account"
                icon="pi pi-check"
                :loading="isSubmitting"
                :disabled="!wizard.canSubmit"
              />
              <Button
                v-else
                type="submit"
                :label="nextLabel"
                icon="pi pi-arrow-right"
                icon-pos="right"
              />
            </div>
          </footer>
        </form>
      </template>
    </template>
  </div>
</template>

<style scoped>
.wizard {
  background: var(--bd-surface);
  border: 1px solid var(--bd-border);
  border-radius: var(--bd-radius);
  box-shadow: var(--bd-shadow-sm);
}

.wizard__header {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 1.25rem 1.5rem;
  border-bottom: 1px solid var(--bd-border);
}

.wizard__body {
  padding: 1.5rem;
}

.wizard__error {
  margin-bottom: 1.25rem;
}

.wizard__footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 1rem 1.5rem;
  background: var(--bd-surface-subtle);
  border-top: 1px solid var(--bd-border);
  border-radius: 0 0 var(--bd-radius) var(--bd-radius);
}

.wizard__nav {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
}

@media (max-width: 720px) {
  .wizard__header,
  .wizard__body {
    padding: 1.25rem 1rem;
  }

  .wizard__footer {
    padding: 1rem;
  }
}
</style>
