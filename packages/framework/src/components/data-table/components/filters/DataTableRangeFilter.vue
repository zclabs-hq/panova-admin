<script setup lang="ts">
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { Button } from '@panova/ui/components/ui/button'
import { toInputString } from '@panova/utils/value'
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

// 数据表格范围筛选器
defineOptions({ name: 'DataTableRangeFilter' })

const props = withDefaults(defineProps<Props>(), {
  modelValue: undefined,
})

const emit = defineEmits<{
  /** 应用后回传起止值，清空时回传 undefined */
  'update:modelValue': [value: unknown[] | undefined]
}>()

interface Props {
  /** 当前范围值，约定为 [min, max] */
  modelValue?: unknown[]
}

const { t } = useI18n()

/** 最小值输入期间的草稿 */
const rangeMin = ref('')

/** 最大值输入期间的草稿 */
const rangeMax = ref('')

/**
 * 将外部范围值同步到两个输入框草稿
 *
 * @param value 当前输入或选择的值
 */
function syncRange(value: unknown[] | undefined) {
  rangeMin.value = typeof value?.[0] === 'number'
    ? String(value[0])
    : ''
  rangeMax.value = typeof value?.[1] === 'number'
    ? String(value[1])
    : ''
}

/**
 * 输入值转成有限数字；空字符串和非法数字都视为未填写
 *
 * @param value 当前输入或选择的值
 * @returns 有效数字；未填写或数字不合法时返回 undefined
 */
function parseNumber(value: string) {
  if (value.trim() === '') {
    return undefined
  }

  const parsed = Number(value)

  return Number.isFinite(parsed)
    ? parsed
    : undefined
}

/**
 * 更新最小值输入草稿
 *
 * @param value 当前输入或选择的值
 */
function handleMinUpdate(value: unknown) {
  rangeMin.value = toInputString(value)
}

/**
 * 更新最大值输入草稿
 *
 * @param value 当前输入或选择的值
 */
function handleMaxUpdate(value: unknown) {
  rangeMax.value = toInputString(value)
}

/** 提交范围值；当上下限都为空时清空过滤 */
function handleCommitRange() {
  const min = parseNumber(rangeMin.value)

  const max = parseNumber(rangeMax.value)

  emit('update:modelValue', min == null && max == null
    ? undefined
    : [min, max])
}

// 只在外部范围的起止值变化时回写，输入过程中的草稿保持不动
watch(
  [
    () => props.modelValue?.[0],
    () => props.modelValue?.[1],
  ],
  ([start, end], previous) => {
    if (previous?.length === 2 && start === previous[0] && end === previous[1])
      return
    syncRange(props.modelValue)
  },
  { immediate: true },
)
</script>

<template>
  <!-- 范围筛选：填写最小值和最大值，点击应用按钮生效 -->
  <div class="col gap-tight">
    <div class="row gap-tight">
      <TextInput
        :model-value="rangeMin"
        type="number"
        :clearable="false"
        class="min-w-0 flex-1"
        :placeholder="t('dataTable.min')"
        :aria-label="t('dataTable.min')"
        @update:model-value="handleMinUpdate"
      />
      <TextInput
        :model-value="rangeMax"
        type="number"
        :clearable="false"
        class="min-w-0 flex-1"
        :placeholder="t('dataTable.max')"
        :aria-label="t('dataTable.max')"
        @update:model-value="handleMaxUpdate"
      />
    </div>
    <Button type="button" size="sm" @click="handleCommitRange">
      {{ t('dataTable.apply') }}
    </Button>
  </div>
</template>
