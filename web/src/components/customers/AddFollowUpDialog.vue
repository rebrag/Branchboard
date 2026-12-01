<script setup lang="ts">
import { toTypedSchema } from '@vee-validate/zod'
import Button from 'primevue/button'
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import { useToast } from 'primevue/usetoast'
import { useForm } from 'vee-validate'
import { computed, ref, watch } from 'vue'

import { ApiError } from '@/api/http'
import FormField from '@/components/common/FormField.vue'
import { useCustomerProfileStore } from '@/stores/customerProfile'
import { addDays, todayDateOnly } from '@/utils/dates'
import { getErrorMessage } from '@/utils/errors'
import { formatDate } from '@/utils/format'
import { createFollowUpSchema, MAX_TITLE_LENGTH } from '@/validation/crmForms'

const visible = defineModel<boolean>('visible', { required: true })

const profile = useCustomerProfileStore()
const toast = useToast()

const today = ref(todayDateOnly())

const quickDates = computed(() => [
  { label: 'Today', value: today.value },
  { label: 'Tomorrow', value: addDays(today.value, 1) },
  { label: 'In 1 week', value: addDays(today.value, 7) },
])

const { errors, defineField, handleSubmit, resetForm, setErrors, isSubmitting } = useForm({
  validationSchema: computed(() => toTypedSchema(createFollowUpSchema(today.value))),
  initialValues: { title: '', dueDate: '' },
})

const [title] = defineField('title')
const [dueDate] = defineField('dueDate')

const submitError = ref<string | null>(null)

// Start from a clean form, due tomorrow, every time the dialog opens.
watch(visible, (isVisible) => {
  if (isVisible) {
    today.value = todayDateOnly()
    resetForm({ values: { title: '', dueDate: addDays(today.value, 1) } })
    submitError.value = null
  }
})

const submit = handleSubmit(async (values) => {
  submitError.value = null

  try {
    const task = await profile.addTask({ title: values.title, dueDate: values.dueDate })
    visible.value = false
    toast.add({
      severity: 'success',
      summary: 'Follow-up added',
      detail: `Due ${formatDate(task.dueDate)}.`,
      life: 3000,
    })
  } catch (error) {
    if (error instanceof ApiError && error.isValidationError) {
      setErrors({
        title: error.fieldErrors.title?.[0],
        dueDate: error.fieldErrors.dueDate?.[0],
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
    header="Add follow-up"
    :style="{ width: '32rem' }"
    :breakpoints="{ '640px': '94vw' }"
    :draggable="false"
  >
    <form id="add-follow-up-form" class="form-stack" novalidate @submit.prevent="submit">
      <Message v-if="submitError" severity="error" :closable="false">{{ submitError }}</Message>

      <FormField
        v-slot="{ describedBy, invalid }"
        label="What needs to happen?"
        input-id="follow-up-title"
        :error="errors.title"
      >
        <InputText
          id="follow-up-title"
          v-model="title"
          :maxlength="MAX_TITLE_LENGTH"
          placeholder="e.g. Call back with CD rates"
          autocomplete="off"
          :invalid="invalid"
          :aria-describedby="describedBy"
          fluid
        />
      </FormField>

      <FormField
        v-slot="{ describedBy, invalid }"
        label="Due date"
        input-id="follow-up-due-date"
        :error="errors.dueDate"
      >
        <InputText
          id="follow-up-due-date"
          v-model="dueDate"
          type="date"
          :min="today"
          :invalid="invalid"
          :aria-describedby="describedBy"
          fluid
        />
        <div class="quick-dates" role="group" aria-label="Quick due dates">
          <Button
            v-for="option in quickDates"
            :key="option.label"
            type="button"
            :label="option.label"
            size="small"
            severity="secondary"
            :outlined="dueDate !== option.value"
            :aria-pressed="dueDate === option.value"
            @click="dueDate = option.value"
          />
        </div>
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
        form="add-follow-up-form"
        label="Add follow-up"
        icon="pi pi-check"
        :loading="isSubmitting"
      />
    </template>
  </Dialog>
</template>

<style scoped>
.quick-dates {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
</style>
