<script setup lang="ts">
import type { JobLogScopeGroupResult } from '#/service/api'
import type { JobLogClearFormValues } from '../shared'
import { FormField, FormGrid, FormSection, FormSheet } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { computed, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { JOB_DICT_TYPE, JOB_LOG_CLEAR_STRATEGY } from '#/enums'
import { useJobLogClearSchema } from '../form/schema'

// 清理范围表单
defineOptions({ name: 'JobLogClearSheet' })

const props = defineProps<{
  /** 抽屉是否打开 */
  open: boolean
  /** 清理请求是否进行中 */
  saving: boolean
  /** 当前可访问的现存和历史分组 */
  groups: JobLogScopeGroupResult[]
  /** 默认选中的执行器分组 */
  defaultGroup?: number
}>()

const emit = defineEmits<{
  /** 抽屉开关变化 */
  'update:open': [value: boolean]
  /** 提交清理范围 */
  'submit': [value: JobLogClearFormValues]
}>()

const { t } = useI18n()

/** 清理策略字典 */
const clearStrategyDict = useDict(JOB_DICT_TYPE.JOB_LOG_CLEAR_STRATEGY)

/** 失败提交时定位首个错误字段 */
const formId = useId()

/** 清理范围的字段级校验 */
const schema = useJobLogClearSchema()

/** 清理表单只把已校验的原生参数交给页面 */
const form = useForm({
  defaultValues: { jobGroup: 0, jobId: 0, type: JOB_LOG_CLEAR_STRATEGY.OLDER_THAN_ONE_MONTH } satisfies JobLogClearFormValues,
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(schema),
  },
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  onSubmit: ({ value }) => emit('submit', value),
})

/** 清理抽屉沿用父页面开关 */
const sheetOpen = computed({
  get: () => props.open,
  set: value => emit('update:open', value),
})

/** 可访问分组下拉选项 */
const groupOptions = computed(() => props.groups.map(group => ({ value: group.id, label: group.name })))

/** 每次打开时重置范围和上次校验错误 */
watch(() => props.open, (open) => {
  if (open) {
    // 清理仍要求明确分组，查询全部时默认第一个授权组
    const groupId = props.groups.find(group => group.id === props.defaultGroup)?.id ?? props.groups[0]?.id ?? 0

    form.reset({ jobGroup: groupId, jobId: 0, type: JOB_LOG_CLEAR_STRATEGY.OLDER_THAN_ONE_MONTH })
  }
})

/** 保存期间不重复提交 */
function handleSubmit() {
  if (!props.saving)
    void form.handleSubmit()
}
</script>

<template>
  <FormSheet
    v-model:open="sheetOpen"
    :content-id="formId"
    :title="t('page.job.clear')"
    :description="t('page.job.clearHint')"
    width="sm"
    :ok-text="t('page.job.clear')"
    :ok-disabled="props.groups.length === 0"
    :loading="props.saving"
    @submit="handleSubmit"
  >
    <FormSection :title="t('page.job.clearRange')">
      <FormGrid :columns="1">
        <form.Field name="jobGroup">
          <template #default="{ field }">
            <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.job.executor')" required :errors="fieldErrors(field)">
              <OptionSelect
                v-bind="control"
                :model-value="field.state.value"
                :options="groupOptions"
                :disabled="props.saving"
                @update:model-value="value => field.handleChange(Number(value))"
                @blur="field.handleBlur"
              />
            </FormField>
          </template>
        </form.Field>
        <form.Field name="jobId">
          <template #default="{ field }">
            <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.job.task')" :errors="fieldErrors(field)">
              <TextInput
                v-bind="control"
                type="number"
                min="0"
                step="1"
                :model-value="field.state.value"
                :disabled="props.saving"
                @update:model-value="value => field.handleChange(value === '' ? 0 : Number(value))"
                @blur="field.handleBlur"
              />
            </FormField>
          </template>
        </form.Field>
        <form.Field name="type">
          <template #default="{ field }">
            <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.job.clearRange')" required :errors="fieldErrors(field)">
              <OptionSelect
                v-bind="control"
                :model-value="field.state.value"
                :options="clearStrategyDict.options.value"
                :disabled="props.saving"
                @update:model-value="value => field.handleChange(Number(value))"
                @blur="field.handleBlur"
              />
            </FormField>
          </template>
        </form.Field>
      </FormGrid>
    </FormSection>
  </FormSheet>
</template>
