<script setup lang="ts">
import { FormField, FormGrid, FormSection, FormSheet, StatusSwitch } from '@panova/framework/components/form'
import { fieldErrors, focusFirstInvalidField } from '@panova/framework/lib/form'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Textarea } from '@panova/ui/components/ui/textarea'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { createDefaultDemoForm, createDemoFormSchema, DEMO_DEPT_OPTIONS, simulateSave } from '../shared'

// 抽屉表单演示：两列字段、分组标题、提交校验与定位首个错误字段
defineOptions({ name: 'PlaygroundFormSheet' })

/** 抽屉开关 */
const open = defineModel<boolean>('open', { required: true })

const { t } = useI18n()

/** 表单字段关联的稳定 ID */
const formId = useId()

/** 模拟保存中的状态 */
const { state: submitting, setTrue: startSubmit, setFalse: stopSubmit } = useBoolean()

/** 演示表单：首次提交时校验，之后随输入实时校验 */
const form = useForm({
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  defaultValues: createDefaultDemoForm(),
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: createDemoFormSchema(),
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
    form.reset(createDefaultDemoForm())
})
</script>

<template>
  <FormSheet
    v-model:open="open"
    :content-id="formId"
    :title="t('page.playground.form.sheetTitle')"
    :loading="submitting"
    @submit="form.handleSubmit()"
  >
    <div class="col gap-loose">
      <!-- 基本信息：两列排布 -->
      <FormSection :title="t('form.section.basic')">
        <FormGrid>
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

          <form.Field name="email">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('fields.email')" required :errors="fieldErrors(field)">
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.email') })"
                  @update:model-value="(v) => field.handleChange(String(v))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="phone">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('fields.phone')" :errors="fieldErrors(field)">
                <TextInput
                  v-bind="control"
                  :model-value="field.state.value"
                  :placeholder="t('fields.inputPlaceholder', { label: t('fields.phone') })"
                  @update:model-value="(v) => field.handleChange(String(v))"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>

      <!-- 其他设置：状态与跨两列的备注 -->
      <FormSection :title="t('form.section.settings')">
        <FormGrid>
          <form.Field name="status">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('common.status')">
                <StatusSwitch v-bind="control" :model-value="field.state.value" @update:model-value="(v) => field.handleChange(v)" />
              </FormField>
            </template>
          </form.Field>

          <form.Field name="remark">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('fields.remark')" class="md:col-span-2">
                <Textarea
                  v-bind="control"
                  :model-value="field.state.value"
                  :rows="3"
                  @update:model-value="(v) => field.handleChange(String(v))"
                />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>
    </div>
  </FormSheet>
</template>
