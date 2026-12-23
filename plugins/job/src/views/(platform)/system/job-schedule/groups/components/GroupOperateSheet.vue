<script setup lang="ts">
import type { JobGroupResult } from '#/service/api'
import type { JobGroupFormValues } from '../shared'
import { FormField, FormGrid, FormSection, FormSheet } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { SegmentedButtonGroup } from '@panova/ui/components/ui-ext/segmented-button-group'
import { Textarea } from '@panova/ui/components/ui/textarea'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { computed, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { JOB_ADDRESS_MODE, JOB_DICT_TYPE } from '#/enums'
import { useGroupFormSchema } from '../form/schema'

// 执行器新增与编辑使用同一表单抽屉
defineOptions({ name: 'GroupOperateSheet' })

const props = defineProps<{
  /** 抽屉是否打开 */
  open: boolean
  /** 保存请求是否进行中 */
  saving: boolean
  /** 当前编辑的执行器，新建时为空 */
  editing: JobGroupResult | null
  /** 表单初值 */
  value: JobGroupFormValues
}>()

const emit = defineEmits<{
  /** 抽屉开关变化 */
  'update:open': [value: boolean]
  /** 提交校验后的执行器字段 */
  'submit': [value: JobGroupFormValues]
}>()

const { t } = useI18n()

/** 执行器地址类型字典 */
const addressModeDict = useDict(JOB_DICT_TYPE.JOB_ADDRESS_MODE)

/** 执行器注册方式分段选项 */
const addressModeOptions = computed(() =>
  addressModeDict.options.value.map(o => ({
    value: Number(o.value),
    label: o.label,
  })),
)

/** 每个抽屉实例独立的字段 ID */
const formId = useId()

/** 执行器字段校验规则 */
const { schema } = useGroupFormSchema(() => props.editing !== null)

/** 只在打开抽屉时从当前页面状态重置表单 */
const form = useForm({
  defaultValues: { ...props.value },
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(schema),
  },
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  onSubmit: ({ value }) => emit('submit', value),
})

watch(() => props.open, (open) => {
  if (open)
    form.reset({ ...props.value })
})

/** 关闭抽屉时通知页面结束编辑 */
const sheetOpen = computed({
  get: () => props.open,
  set: value => emit('update:open', value),
})

/** 编辑时使用另一标题 */
const title = computed(() => t(props.editing ? 'page.job.editExecutor' : 'page.job.createExecutor'))
</script>

<template>
  <FormSheet
    v-model:open="sheetOpen"
    :content-id="formId"
    :title="title"
    :loading="props.saving"
    @submit="form.handleSubmit()"
  >
    <FormSection :title="t('page.job.executor')">
      <FormGrid>
        <form.Field name="appname">
          <template #default="{ field }">
            <FormField
              :id="`${formId}-${field.name}`"
              v-slot="{ control }"
              label="AppName"
              required
              :errors="fieldErrors(field)"
            >
              <TextInput
                v-bind="control"
                :disabled="props.saving || Boolean(props.editing)"
                :model-value="field.state.value"
                @update:model-value="v => field.handleChange(String(v))"
                @blur="field.handleBlur"
              />
            </FormField>
          </template>
        </form.Field>

        <form.Field name="name">
          <template #default="{ field }">
            <FormField
              :id="`${formId}-${field.name}`"
              v-slot="{ control }"
              :label="t('page.job.executor')"
              required
              :errors="fieldErrors(field)"
            >
              <TextInput
                v-bind="control"
                :disabled="props.saving"
                :model-value="field.state.value"
                @update:model-value="v => field.handleChange(String(v))"
                @blur="field.handleBlur"
              />
            </FormField>
          </template>
        </form.Field>

        <form.Field name="accessToken">
          <template #default="{ field }">
            <FormField
              :id="`${formId}-${field.name}`"
              v-slot="{ control }"
              label="AccessToken"
              :hint="props.editing ? t('page.job.accessTokenKeepHint') : t('page.job.accessTokenHint')"
              :required="!props.editing"
              class="md:col-span-2"
              :errors="fieldErrors(field)"
            >
              <TextInput
                v-bind="control"
                autocomplete="off"
                :disabled="props.saving"
                :model-value="field.state.value"
                @update:model-value="v => field.handleChange(String(v))"
                @blur="field.handleBlur"
              />
            </FormField>
          </template>
        </form.Field>

        <form.Field name="addressType">
          <template #default="{ field }">
            <FormField
              :id="`${formId}-${field.name}`"
              class="md:col-span-2"
              :label="t('page.job.addressType')"
              required
              :errors="fieldErrors(field)"
            >
              <SegmentedButtonGroup
                class="w-fit"
                :disabled="props.saving"
                :model-value="field.state.value"
                :options="addressModeOptions"
                @update:model-value="v => field.handleChange(v)"
              />
            </FormField>

            <form.Field v-if="field.state.value === JOB_ADDRESS_MODE.MANUAL" name="addressList">
              <template #default="{ field: addressField }">
                <FormField
                  :id="`${formId}-${addressField.name}`"
                  v-slot="{ control }"
                  :label="t('page.job.addresses')"
                  required
                  class="md:col-span-2"
                  :errors="fieldErrors(addressField)"
                >
                  <Textarea
                    v-bind="control"
                    :disabled="props.saving"
                    :model-value="addressField.state.value"
                    @update:model-value="v => addressField.handleChange(String(v))"
                    @blur="addressField.handleBlur"
                  />
                </FormField>
              </template>
            </form.Field>
          </template>
        </form.Field>
      </FormGrid>
    </FormSection>
  </FormSheet>
</template>
