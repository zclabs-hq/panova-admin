<script setup lang="ts">
import type { AcceptableValue } from 'reka-ui'
import type { HTMLAttributes } from 'vue'
import type { SelectOption } from '../select'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@panova/ui/components/ui/select'
import { INPUT_GROUP_LABEL_KEY, useInputGroupLabel } from '@panova/ui/composables/useInputGroupLabel'
import { cn } from '@panova/ui/lib/cn'
import { isPresent } from '@panova/utils/value'
import { computed, inject, watchSyncEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { ClearableControl } from '../clearable'

// 输入框组内的无边框下拉：套在 InputGroup 里当左侧字段选择或右侧筛选，边框和焦点环交给外层 InputGroup 统一描边
defineOptions({ name: 'InputGroupSelect', inheritAttrs: false })

const props = withDefaults(defineProps<{
  /** 当前值；空字符串和 null 表示未选择 */
  modelValue?: ModelValue
  /** 可选项，也可以直接传入 `useDict().options` */
  options?: SelectOption[]
  /** 没有选择时显示的占位文字 */
  placeholder?: string
  /** 是否禁用整个选择框 */
  disabled?: boolean
  /** 有业务值时展示清除按钮，清除后写回空字符串 */
  clearable?: boolean
  /** 输入框组中的布局角色；filter 填满剩余空间，field 保持内容宽度 */
  variant?: 'filter' | 'field'
  /** 整个选择框的额外样式类，可覆盖 variant 的默认布局 */
  class?: HTMLAttributes['class']
}>(), {
  options: () => [],
  clearable: true,
  variant: 'filter',
})

const emit = defineEmits<{
  /** 新选中的业务值，清除后为空字符串 */
  'update:modelValue': [value: OptionValue | '']
}>()

type OptionValue = SelectOption['value']
type ModelValue = Nullish<OptionValue | ''>

const { t } = useI18n()

/** 左侧按钮说明操作，选中项的名称留给右侧输入框 */
const groupLabel = useInputGroupLabel(() => props.variant === 'field'
  ? t('advancedFilter.selectField')
  : undefined)

/** 调用方未提供占位文字时使用通用选择提示 */
const effectivePlaceholder = computed(() => props.placeholder ?? t('fields.selectPrompt'))

/** 根据布局角色设置宽度类；必须落在真正参与 InputGroup flex 的那一层 */
const variantClass = computed(() => (props.variant === 'field'
  ? 'shrink-0'
  : 'min-w-0 flex-1'))

/**
 * 比较时统一转成字符串
 *
 * @param value 选项值
 * @returns 用来比较选项的字符串
 */
function optionKey(value: OptionValue): string {
  return String(value)
}

/** 基础选择组件使用的字符串键，未选择时不传值以显示占位文字 */
const currentKey = computed(() => isPresent(props.modelValue)
  ? optionKey(props.modelValue)
  : undefined)

/** 选中项的文案，同时供左侧字段选择器和右侧输入框使用 */
const currentLabel = computed(() => {
  const key = currentKey.value

  return key === undefined
    ? undefined
    : props.options.find(option => optionKey(option.value) === key)?.label
})

/** 只有左侧字段选择器向同组控件提供名称，普通筛选项不参与 */
const group = inject(INPUT_GROUP_LABEL_KEY, undefined)

if (group) {
  watchSyncEffect((onCleanup) => {
    if (props.variant !== 'field')
      return
    group.fieldLabel.value = currentLabel.value
    onCleanup(() => {
      group.fieldLabel.value = undefined
    })
  })
}

/** 有实际选中值且未禁用时才显示清除按钮 */
const showClear = computed(() => {
  return props.clearable && !props.disabled && isPresent(props.modelValue)
})

/**
 * 用字符串键找回原始选项，保留选项值原来的数字或字符串类型
 *
 * @param value 基础选择组件回传的字符串键
 */
function handleUpdate(value: AcceptableValue) {
  const key = String(value ?? '')

  const option = props.options.find(item => optionKey(item.value) === key)

  emit('update:modelValue', option?.value ?? key)
}
</script>

<template>
  <!-- 去掉 SelectRoot 的额外盒模型，使触发器直接参与 InputGroup 布局，避免覆盖标题 -->
  <div class="contents *:data-[slot=select]:contents">
    <Select
      :model-value="currentKey"
      :disabled="props.disabled"
      @update:model-value="handleUpdate"
    >
      <ClearableControl
        :clearable="showClear"
        trailing-icon
        :disabled="props.disabled"
        :class="cn(variantClass, props.class)"
        @clear="emit('update:modelValue', '')"
      >
        <SelectTrigger
          v-bind="$attrs"
          :aria-label="groupLabel"
          data-group-focus
          size="sm"
          class="h-control w-full min-w-0 rounded-none border-0 bg-transparent px-tight outline-none hover:bg-transparent focus-visible:ring-0 dark:bg-transparent dark:hover:bg-transparent"
        >
          <SelectValue :placeholder="effectivePlaceholder">
            <template v-if="currentLabel">
              {{ currentLabel }}
            </template>
            <template v-else>
              <span class="text-muted-foreground">{{ effectivePlaceholder }}</span>
            </template>
          </SelectValue>
        </SelectTrigger>
      </ClearableControl>

      <SelectContent>
        <SelectGroup class="option-list">
          <SelectItem
            v-for="option in props.options"
            :key="optionKey(option.value)"
            :value="optionKey(option.value)"
            :disabled="option.disabled"
            class="select-option-row pr-control"
          >
            {{ option.label }}
          </SelectItem>
        </SelectGroup>
      </SelectContent>
    </Select>
  </div>
</template>
