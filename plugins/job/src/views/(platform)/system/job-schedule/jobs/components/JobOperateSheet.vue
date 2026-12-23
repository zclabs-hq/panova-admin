<script setup lang="ts">
import type { JobGroupResult, JobTaskResult } from '#/service/api'
import type { JobTaskFormValues } from '../shared'
import { FormField, FormGrid, FormSection, FormSheet } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { fieldErrors, focusFirstInvalidField, toDynamicSchema } from '@panova/framework/lib/form'
import { useAuthStore } from '@panova/framework/stores/auth'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { LoadingButton } from '@panova/ui/components/ui-ext/loading-button'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Textarea } from '@panova/ui/components/ui/textarea'
import { revalidateLogic, useForm } from '@tanstack/vue-form'
import { computed, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { JOB_BLOCK_STRATEGY, JOB_DICT_TYPE, JOB_GLUE_TYPE, JOB_MISFIRE_STRATEGY, JOB_ROUTE_STRATEGY, JOB_SCHEDULE_TYPE } from '#/enums'
import { formatJobDateTime, jobDateTimeISO } from '../../shared'
import { useJobFormSchema } from '../form/schema'
import { isJobIntervalValid } from '../shared'
import JobScheduleInput from './JobScheduleInput.vue'

// 任务新增与编辑抽屉
defineOptions({ name: 'JobOperateSheet' })

const props = defineProps<{
  /** 抽屉是否打开 */
  open: boolean
  /** 保存请求是否进行中 */
  saving: boolean
  /** 编辑的任务；新建时为空 */
  editing: JobTaskResult | null
  /** 当前可访问的执行器分组 */
  groups: JobGroupResult[]
  /** 父页面提供的表单初值 */
  value: JobTaskFormValues
  /** 当前调度配置预览得到的原生日期文本 */
  nextTimes: string[]
  /** 下次时间预览请求是否进行中 */
  previewLoading?: boolean
}>()

const emit = defineEmits<{
  /** 抽屉开关变化 */
  'update:open': [value: boolean]
  /** 提交通过校验的全部任务字段 */
  'submit': [value: JobTaskFormValues]
  /** 以原生调度类型和配置请求预览 */
  'preview': [scheduleType: JOB_SCHEDULE_TYPE, scheduleConf: string]
  /** 清空与当前调度配置不符的预览 */
  'clearPreview': []
}>()

const { t } = useI18n()

/** 下次触发时间预览仍按独立按钮权限显示 */
const auth = useAuthStore()

/** 编辑已有任务时锁定现有运行模式，新建任务默认固定 BEAN */
const isEdit = computed(() => Boolean(props.editing))

/** 表单作用域供失败提交后定位首个错误字段 */
const formId = useId()

/** 条件校验直接把错误挂到对应字段 */
const formSchema = useJobFormSchema({ isEdit })

/** 任务配置表单；提交成功由父页面负责请求和关闭抽屉 */
const form = useForm({
  defaultValues: { ...props.value },
  canSubmitWhenInvalid: true,
  validationLogic: revalidateLogic({ mode: 'submit', modeAfterSubmission: 'change' }),
  validators: {
    onDynamic: toDynamicSchema(formSchema),
  },
  onSubmitInvalid: () => { void focusFirstInvalidField(formId) },
  onSubmit: ({ value }) => emit('submit', value),
})

/** 预览和条件字段读取同一份表单值 */
const formValues = form.useSelector(state => state.values)

/** 切换类型时分别保留草稿，不把 Cron 表达式带进间隔输入 */
const scheduleDrafts = ref<Record<string, string>>({})

/** 配置项名称与当前调度类型对应 */
const scheduleLabel = computed(() => t(formValues.value.scheduleType === JOB_SCHEDULE_TYPE.FIX_RATE
  ? 'page.job.intervalLabel'
  : 'page.job.cronLabel'))

/** 在字段旁说明单位或格式 */
const scheduleHint = computed(() => t(formValues.value.scheduleType === JOB_SCHEDULE_TYPE.FIX_RATE
  ? 'page.job.intervalHint'
  : 'page.job.cronHint'))

/** 无定时或无效间隔不请求预览，Cron 语义仍由原生接口校验 */
const canPreview = computed(() => formValues.value.scheduleType === JOB_SCHEDULE_TYPE.FIX_RATE
  ? isJobIntervalValid(formValues.value.scheduleConf)
  : formValues.value.scheduleType === JOB_SCHEDULE_TYPE.CRON && Boolean(formValues.value.scheduleConf.trim()))

/** 抽屉开关沿用父页面状态 */
const sheetOpen = computed({
  get: () => props.open,
  set: value => emit('update:open', value),
})

/** 当前用户可选的执行器分组 */
const groupOptions = computed(() => props.groups.map(group => ({ value: group.id, label: group.name })))

/** 调度类型选项 */
const scheduleTypeOptions = useDict(JOB_DICT_TYPE.JOB_SCHEDULE_TYPE).options

/** 过期处理策略选项 */
const misfireStrategyOptions = useDict(JOB_DICT_TYPE.JOB_MISFIRE_STRATEGY).options

/** 路由策略选项 */
const routeStrategyOptions = useDict(JOB_DICT_TYPE.JOB_ROUTE_STRATEGY).options

/** 任务运行模式字典 */
const glueTypeDict = useDict(JOB_DICT_TYPE.JOB_GLUE_TYPE)

/** 新建任务仅开放 BEAN 模式，编辑已有任务保留完整字典以便回显历史模式 */
const glueTypeOptions = computed(() => isEdit.value
  ? glueTypeDict.options.value
  : glueTypeDict.options.value.filter(option => option.value === JOB_GLUE_TYPE.BEAN))

/** 阻塞策略选项 */
const blockStrategyOptions = useDict(JOB_DICT_TYPE.JOB_BLOCK_STRATEGY).options

/**
 * 把下拉框的值换成字段对应的枚举成员，下拉只提供枚举内的选项
 * @param values 字段使用的枚举
 * @param value 下拉框选中的值
 * @returns 对应的枚举成员，不在枚举内时为 undefined
 */
function findEnumValue<T extends string>(values: Record<string, T>, value: unknown): T | undefined {
  return Object.values(values).find(item => item === value)
}

/**
 * 写回过期处理策略，不在枚举内的值保持原选择
 * @param value 下拉框选中的值
 */
function handleMisfireStrategy(value: unknown) {
  form.setFieldValue('misfireStrategy', current => findEnumValue(JOB_MISFIRE_STRATEGY, value) ?? current)
}

/**
 * 写回路由策略，不在枚举内的值保持原选择
 * @param value 下拉框选中的值
 */
function handleRouteStrategy(value: unknown) {
  form.setFieldValue('executorRouteStrategy', current => findEnumValue(JOB_ROUTE_STRATEGY, value) ?? current)
}

/**
 * 写回阻塞策略，不在枚举内的值保持原选择
 * @param value 下拉框选中的值
 */
function handleBlockStrategy(value: unknown) {
  form.setFieldValue('executorBlockStrategy', current => findEnumValue(JOB_BLOCK_STRATEGY, value) ?? current)
}

/** 每次打开抽屉都从父页面给出的任务快照重置字段和校验状态 */
watch(() => props.open, (open) => {
  if (open) {
    scheduleDrafts.value = { [props.value.scheduleType]: props.value.scheduleConf }
    form.reset({ ...props.value })
    emit('clearPreview')
  }
})

/** 调度配置变更后立即丢弃旧时间预览 */
watch([
  () => formValues.value.scheduleType,
  () => formValues.value.scheduleConf,
], () => emit('clearPreview'))

/**
 * 切换类型只更新未保存的表单，切回时恢复对应配置
 * @param value 下拉框选中的调度类型
 */
function handleScheduleType(value: unknown) {
  const nextType = findEnumValue(JOB_SCHEDULE_TYPE, value)

  if (!nextType)
    return
  scheduleDrafts.value[formValues.value.scheduleType] = formValues.value.scheduleConf
  form.setFieldValue('scheduleType', nextType)
  form.setFieldValue('scheduleConf', nextType === JOB_SCHEDULE_TYPE.NONE
    ? ''
    : scheduleDrafts.value[nextType] ?? '')
}

/** 预览只读取当前选择的调度类型与配置，不转换日期或时区 */
function handlePreview() {
  if (props.previewLoading || !canPreview.value)
    return
  emit('preview', formValues.value.scheduleType, formValues.value.scheduleConf)
}
</script>

<template>
  <FormSheet
    v-model:open="sheetOpen"
    :content-id="formId"
    :title="t(isEdit ? 'page.job.edit' : 'page.job.create')"
    width="lg"
    :loading="props.saving"
    @submit="form.handleSubmit()"
  >
    <div class="col gap-loose">
      <FormSection :title="t('page.job.basic')">
        <FormGrid>
          <form.Field name="jobGroup">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.job.executor')" required :errors="fieldErrors(field)">
                <OptionSelect v-bind="control" :model-value="field.state.value" :options="groupOptions" @update:model-value="value => field.handleChange(Number(value))" />
              </FormField>
            </template>
          </form.Field>
          <form.Field name="name">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.job.jobName')" required :errors="fieldErrors(field)">
                <TextInput v-bind="control" :model-value="field.state.value" @update:model-value="value => field.handleChange(String(value))" @blur="field.handleBlur" />
              </FormField>
            </template>
          </form.Field>
          <form.Field name="author">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.job.author')" required :errors="fieldErrors(field)">
                <TextInput v-bind="control" :model-value="field.state.value" @update:model-value="value => field.handleChange(String(value))" @blur="field.handleBlur" />
              </FormField>
            </template>
          </form.Field>
          <form.Field name="alarmEmail">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.job.alarmEmail')" :errors="fieldErrors(field)">
                <TextInput v-bind="control" type="email" :model-value="field.state.value" @update:model-value="value => field.handleChange(String(value))" @blur="field.handleBlur" />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>

      <FormSection :title="t('page.job.schedule')">
        <FormGrid>
          <form.Field name="scheduleType">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.job.scheduleType')" required :errors="fieldErrors(field)">
                <OptionSelect v-bind="control" :model-value="field.state.value" :options="scheduleTypeOptions" search-mode="none" :disabled="props.saving" @update:model-value="handleScheduleType" />
              </FormField>
            </template>
          </form.Field>
          <form.Field v-if="formValues.scheduleType !== JOB_SCHEDULE_TYPE.NONE" name="scheduleConf">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="scheduleLabel" required :hint="scheduleHint" :errors="fieldErrors(field)">
                <JobScheduleInput
                  :key="`${props.open}-${formValues.scheduleType}`"
                  v-bind="control"
                  :model-value="field.state.value"
                  :schedule-type="formValues.scheduleType"
                  :disabled="props.saving"
                  @update:model-value="field.handleChange"
                  @blur="field.handleBlur"
                />
              </FormField>
            </template>
          </form.Field>
          <p v-else class="self-center text-description-muted">
            {{ t('page.job.noScheduleHint') }}
          </p>
          <form.Field name="misfireStrategy">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.job.misfire')" required :errors="fieldErrors(field)">
                <OptionSelect v-bind="control" :model-value="field.state.value" :options="misfireStrategyOptions" search-mode="none" @update:model-value="handleMisfireStrategy" />
              </FormField>
            </template>
          </form.Field>
          <form.Field name="executorRouteStrategy">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.job.route')" required :errors="fieldErrors(field)">
                <OptionSelect v-bind="control" :model-value="field.state.value" :options="routeStrategyOptions" @update:model-value="handleRouteStrategy" />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
        <div v-if="auth.hasPerm('job:task:next-time') && formValues.scheduleType !== JOB_SCHEDULE_TYPE.NONE" class="col gap-tight">
          <LoadingButton variant="outline" size="sm" class="self-start" :loading="props.previewLoading" :disabled="!canPreview" @click="handlePreview">
            {{ t('page.job.preview') }}
          </LoadingButton>
          <ol v-if="props.nextTimes.length" class="grid gap-tight sm:grid-cols-2" :aria-label="t('page.job.nextTime')">
            <li v-for="(time, index) in props.nextTimes" :key="`${index}-${time}`" class="row gap-tight rounded-md border p-tight text-sm">
              <span class="text-muted-foreground">{{ index + 1 }}</span>
              <time :datetime="jobDateTimeISO(time)">{{ formatJobDateTime(time) }}</time>
            </li>
          </ol>
        </div>
      </FormSection>

      <FormSection :title="t('page.job.execution')">
        <FormGrid>
          <form.Field name="glueType">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.job.mode')" required :hint="t('page.job.beanOnlyHint')" :errors="fieldErrors(field)">
                <OptionSelect v-bind="control" :model-value="field.state.value" :options="glueTypeOptions" search-mode="none" :disabled="true" />
              </FormField>
            </template>
          </form.Field>
          <form.Field name="executorHandler">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.job.handler')" :required="formValues.glueType === JOB_GLUE_TYPE.BEAN" :errors="fieldErrors(field)">
                <TextInput v-bind="control" :model-value="field.state.value" @update:model-value="value => field.handleChange(String(value))" @blur="field.handleBlur" />
              </FormField>
            </template>
          </form.Field>
          <form.Field name="executorBlockStrategy">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.job.block')" required :errors="fieldErrors(field)">
                <OptionSelect v-bind="control" :model-value="field.state.value" :options="blockStrategyOptions" search-mode="none" @update:model-value="handleBlockStrategy" />
              </FormField>
            </template>
          </form.Field>
          <form.Field name="executorTimeout">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.job.timeout')" :errors="fieldErrors(field)">
                <TextInput v-bind="control" type="number" :model-value="field.state.value" @update:model-value="value => field.handleChange(Number(value))" />
              </FormField>
            </template>
          </form.Field>
          <form.Field name="executorFailRetryCount">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.job.retry')" :errors="fieldErrors(field)">
                <TextInput v-bind="control" type="number" :model-value="field.state.value" @update:model-value="value => field.handleChange(Number(value))" />
              </FormField>
            </template>
          </form.Field>
          <form.Field name="childJobId">
            <template #default="{ field }">
              <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.job.child')" :errors="fieldErrors(field)">
                <TextInput v-bind="control" :model-value="field.state.value" @update:model-value="value => field.handleChange(String(value))" />
              </FormField>
            </template>
          </form.Field>
        </FormGrid>
      </FormSection>

      <FormSection :title="t('page.job.param')">
        <form.Field name="executorParam">
          <template #default="{ field }">
            <FormField :id="`${formId}-${field.name}`" v-slot="{ control }" :label="t('page.job.param')" :errors="fieldErrors(field)">
              <Textarea v-bind="control" :model-value="field.state.value" class="min-h-28 font-mono" @update:model-value="value => field.handleChange(String(value))" />
            </FormField>
          </template>
        </form.Field>
      </FormSection>
    </div>
  </FormSheet>
</template>
