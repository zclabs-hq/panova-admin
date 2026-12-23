<script setup lang="ts">
import { FormDialog, FormField } from '@panova/framework/components/form'
import { fieldErrors, focusFirstInvalidField, requiredText } from '@panova/framework/lib/form'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { z } from 'zod'
import { DEMO_DEPT_OPTIONS, simulateSave } from '../shared'

// 弹窗表单演示：字段少时用单列弹窗代替抽屉
defineOptions({ name: 'PlaygroundFormDialog' })

/** 弹窗开关 */
const open = defineModel<boolean>('open', { required: true })

const { t } = useI18n()

/** 表单字段关联的稳定 ID */
const formId = useId()

/** 模拟保存中的状态 */
const { state: submitting, setTrue: startSubmit, setFalse: stopSubmit } = useBoolean()

/** 快速新建只填姓名和部门 */
function createDefaultValues() {
  return { name: '', dept: '' }
}

/** 快速新建表单 */
const form = useForm({
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  defaultValues: createDefaultValues(),
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: z.object({
      name: requiredText(),
      dept: requiredText(),
    }),
  },
  onSubmit: async () => {
    startSubmit()
    try {
      await simulateSave()
      toast.success(t('page.playground.form.saved'))
      open.value = false
    }
    finally {
      stopSubmit()
    }
  },
})

// 每次打开都从空白表单开始
watch(open, (value) => {
  if (value)
    form.reset(createDefaultValues())
})
</script>

<template>
  <FormDialog
    v-model:open="open"
    :content-id="formId"
    :title="t('page.playground.form.dialogTitle')"
    width="sm"
    :loading="submitting"
    @submit="form.handleSubmit()"
  >
    <div class="col gap-base">
      <form.Field name="name">
        <template #default="{ field }">
          <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('fields.name')" required :errors="fieldErrors(field)">
            <TextInput
              v-bind="control"
              :model-value="field.state.value"
              :placeholder="t('fields.inputPlaceholder', { label: t('fields.name') })"
              @update:model-value="(v) => field.handleChange(String(v))"
              @blur="field.handleBlur"
            />
          </FormField>
        </template>
      </form.Field>

      <form.Field name="dept">
        <template #default="{ field }">
          <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.playground.form.dept')" required :errors="fieldErrors(field)">
            <OptionSelect
              v-bind="control"
              :model-value="field.state.value"
              :options="DEMO_DEPT_OPTIONS"
              @update:model-value="(v) => field.handleChange(String(v ?? ''))"
            />
          </FormField>
        </template>
      </form.Field>
    </div>
  </FormDialog>
</template>
