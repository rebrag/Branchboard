<script setup lang="ts">
import { toTypedSchema } from '@vee-validate/zod'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import Message from 'primevue/message'
import Textarea from 'primevue/textarea'
import { useToast } from 'primevue/usetoast'
import { useForm } from 'vee-validate'
import { computed, ref, watch } from 'vue'

import { ApiError } from '@/api/http'
import type { InteractionType } from '@/api/types'
import FormField from '@/components/common/FormField.vue'
import type { OptionCard } from '@/components/common/optionCard'
import OptionCards from '@/components/common/OptionCards.vue'
import { INTERACTION_TYPE_ICONS, INTERACTION_TYPE_LABELS, toOptions } from '@/domain/labels'
import { useCustomerProfileStore } from '@/stores/customerProfile'
import { getErrorMessage } from '@/utils/errors'
import { interactionSchema, MAX_SUMMARY_LENGTH } from '@/validation/crmForms'

const visible = defineModel<boolean>('visible', { required: true })

const profile = useCustomerProfileStore()
const toast = useToast()

const typeOptions: OptionCard<InteractionType>[] = toOptions(INTERACTION_TYPE_LABELS).map(
  (option) => ({ ...option, icon: INTERACTION_TYPE_ICONS[option.value] }),
)

const { errors, defineField, handleSubmit, resetForm, setErrors, isSubmitting } = useForm({
  validationSchema: toTypedSchema(interactionSchema),
  initialValues: { type: null, summary: '' },
})

const [type] = defineField('type')
const [summary] = defineField('summary')

const submitError = ref<string | null>(null)
const remaining = computed(() => MAX_SUMMARY_LENGTH - (summary.value?.length ?? 0))

// Start from a clean form every time the dialog opens.
watch(visible, (isVisible) => {
  if (isVisible) {
    resetForm()
    submitError.value = null
  }
})

const submit = handleSubmit(async (values) => {
  submitError.value = null
  if (values.type === null) return

  try {
    await profile.logInteraction({ type: values.type, summary: values.summary })
    visible.value = false
    toast.add({
      severity: 'success',
      summary: 'Interaction logged',
      detail: 'Added to the top of the timeline.',
      life: 3000,
    })
  } catch (error) {
    if (error instanceof ApiError && error.isValidationError) {
      setErrors({
        type: error.fieldErrors.type?.[0],
        summary: error.fieldErrors.summary?.[0],
      })
    }
    submitError.value = getErrorMessage(error)
  }
})
</script>

<template>
  <Dialog
    v-model:visible="visible"
    modal
    header="Log interaction"
    :style="{ width: '36rem' }"
    :breakpoints="{ '680px': '94vw' }"
    :draggable="false"
  >
    <form id="log-interaction-form" class="form-stack" novalidate @submit.prevent="submit">
      <Message v-if="submitError" severity="error" :closable="false">{{ submitError }}</Message>

      <OptionCards
        v-model="type"
        legend="Type"
        name="interaction-type"
        :options="typeOptions"
        :error="errors.type"
      />

      <FormField
        v-slot="{ describedBy, invalid }"
        label="Summary"
        input-id="interaction-summary"
        :error="errors.summary"
        :help="`What happened, and anything a colleague should know. ${remaining} characters left.`"
      >
        <Textarea
          id="interaction-summary"
          v-model="summary"
          rows="5"
          :maxlength="MAX_SUMMARY_LENGTH"
          :invalid="invalid"
          :aria-describedby="describedBy"
          fluid
        />
      </FormField>
    </form>

    <template #footer>
      <Button
        label="Cancel"
        severity="secondary"
        text
        :disabled="isSubmitting"
        @click="visible = false"
      />
      <Button
        type="submit"
        form="log-interaction-form"
        label="Log interaction"
        icon="pi pi-check"
        :loading="isSubmitting"
      />
    </template>
  </Dialog>
</template>
