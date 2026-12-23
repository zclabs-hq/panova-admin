<script setup lang="ts">
import type { JobIntervalUnit } from '../shared'
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { InputGroupSelect, InputGroupTextInput } from '@panova/ui/components/ui-ext/input-group'
import { Button } from '@panova/ui/components/ui/button'
import { InputGroup } from '@panova/ui/components/ui/input-group'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { JOB_SCHEDULE_TYPE } from '#/enums'
import { isJobIntervalUnit, parseJobInterval, toJobIntervalSeconds } from '../shared'

// 表单属性手动传给内部输入框，避免被绑定到外层布局元素
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  /** 任务使用的调度方式 */
  scheduleType: JOB_SCHEDULE_TYPE
  /** Cron 表达式或整数秒文本 */
  modelValue: string
  /** 保存时不修改草稿 */
  disabled?: boolean
}>()

const emit = defineEmits<{
  /** 将编辑后的 Cron 表达式或间隔秒数传回表单 */
  'update:modelValue': [value: string]
  /** 输入失焦触发表单校验 */
  'blur': []
}>()

const { t } = useI18n()

/** 初次回显不修改任务实际配置 */
const initial = parseJobInterval(props.modelValue)

/** 界面上的时长草稿 */
const amount = ref(initial.amount)

/** 用户选择的时长单位 */
const unit = ref<JobIntervalUnit>(initial.unit)

/** 区分当前输入回显和外部表单重置 */
let emittedValue: string | undefined

/** 固定间隔单位选项 */
const units = computed(() => [
  {
    value: 'SECOND',
    label: t('page.job.intervalUnits.SECOND'),
  },
  {
    value: 'MINUTE',
    label: t('page.job.intervalUnits.MINUTE'),
  },
  {
    value: 'HOUR',
    label: t('page.job.intervalUnits.HOUR'),
  },
])

/** 常用 Cron 表达式，只填入草稿，不自动保存 */
const cronPresets = computed(() => [
  {
    value: '0 */5 * * * ?',
    label: t('page.job.cronEveryFiveMinutes'),
  },
  {
    value: '0 0 * * * ?',
    label: t('page.job.cronEveryHour'),
  },
  {
    value: '0 0 2 * * ?',
    label: t('page.job.cronEveryDayAtTwo'),
  },
])

/** 换算仅由用户编辑触发，初始化和显示不改写秒数 */
function publishInterval() {
  emittedValue = toJobIntervalSeconds(amount.value, unit.value)
  emit('update:modelValue', emittedValue)
}

/**
 * 修改固定间隔数值，空输入仍保留为空供必填校验
 * @param value 输入框内容
 */
function handleAmount(value: string | number) {
  amount.value = String(value)
  publishInterval()
}

/**
 * 用户切换单位时保持显示数值，重新计算待保存的间隔
 * @param value 秒、分钟或小时
 */
function handleUnit(value: unknown) {
  if (!isJobIntervalUnit(value))
    return
  unit.value = value
  publishInterval()
}

watch(() => props.modelValue, (value) => {
  if (value !== emittedValue) {
    // 外部重置或切换任务时重新计算单位
    const draft = parseJobInterval(value)

    amount.value = draft.amount
    unit.value = draft.unit
  }
  emittedValue = undefined
})
</script>

<template>
  <InputGroup v-if="props.scheduleType === JOB_SCHEDULE_TYPE.FIX_RATE">
    <InputGroupTextInput
      v-bind="$attrs"
      :model-value="amount"
      type="number"
      min="0"
      step="any"
      :disabled="props.disabled"
      :placeholder="t('page.job.intervalPlaceholder')"
      @update:model-value="handleAmount"
      @blur="emit('blur')"
    />
    <InputGroupSelect
      :model-value="unit"
      :options="units"
      variant="field"
      :clearable="false"
      :disabled="props.disabled"
      :aria-label="t('page.job.intervalUnit')"
      @update:model-value="handleUnit"
    />
  </InputGroup>
  <div v-else class="col min-w-0 gap-tight">
    <TextInput
      v-bind="$attrs"
      :model-value="props.modelValue"
      :disabled="props.disabled"
      input-class="font-mono text-sm"
      :placeholder="t('page.job.cronPlaceholder')"
      @update:model-value="value => emit('update:modelValue', String(value))"
      @blur="emit('blur')"
    />
    <div class="row flex-wrap gap-tight">
      <Button
        v-for="preset in cronPresets"
        :key="preset.value"
        type="button"
        variant="outline"
        size="sm"
        :disabled="props.disabled"
        @click="emit('update:modelValue', preset.value)"
      >
        {{ preset.label }}
      </Button>
    </div>
  </div>
</template>
