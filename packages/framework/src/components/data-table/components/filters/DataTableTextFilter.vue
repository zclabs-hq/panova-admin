<script setup lang="ts">
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { toInputString } from '@panova/utils/value'
import { watchDebounced } from '@vueuse/core'
import { ref, watch } from 'vue'
import { FILTER_INPUT_DEBOUNCE_MS } from '../../filter/constants'

// 数据表格文本筛选器
defineOptions({ name: 'DataTableTextFilter' })

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  placeholder: '',
  inputType: 'text',
})

const emit = defineEmits<{
  /** 提交新的文本筛选值 */
  'update:modelValue': [value: string]
}>()

interface Props {
  /** 当前输入值 */
  modelValue?: string
  /** 输入框占位文案 */
  placeholder?: string
  /** 输入框类型，text 用来普通文本，date 用来日期输入 */
  inputType?: 'text' | 'date'
}

/** 用户输入期间的文本草稿 */
const draft = ref(props.modelValue)

/** 外部 modelValue 变化时回写本地草稿，保持受控与非即时提交兼容 */
watch(
  () => props.modelValue,
  (value) => {
    if (value !== draft.value) {
      draft.value = value
    }
  },
)

// 停止输入后才回传，避免每个字符都触发一次筛选
watchDebounced(
  draft,
  value => emit('update:modelValue', value),
  { debounce: FILTER_INPUT_DEBOUNCE_MS },
)

/**
 * 输入框返回值的类型不固定，这里统一转成字符串
 *
 * @param value 当前输入或选择的值
 */
function handleDraftUpdate(value: unknown) {
  draft.value = toInputString(value)
}
</script>

<template>
  <!-- 文本筛选：输入关键字过滤，停止输入后才提交 -->
  <div class="col gap-tight">
    <TextInput
      :model-value="draft"
      :type="props.inputType"
      :clearable="props.inputType !== 'date'"
      :placeholder="props.placeholder"
      :aria-label="props.placeholder"
      @update:model-value="handleDraftUpdate"
    />
  </div>
</template>
