<script setup lang="ts">
import { TextInput } from '@panova/ui/components/ui-ext/input'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { Switch } from '@panova/ui/components/ui/switch'
import { useI18n } from 'vue-i18n'
import LabeledCheckbox from './LabeledCheckbox.vue'

// 驱动动态配置项控件：根据字段类型渲染开关、下拉或文本/密钥输入框及清除复选框
defineOptions({ name: 'DriverConfigFieldControl' })

const props = withDefaults(defineProps<Props>(), {
  options: () => [],
})

const emit = defineEmits<{
  /** 表单值变更 */
  'update:modelValue': [value: string]
  /** 输入框失焦 */
  'blur': []
  /** 清除密钥勾选状态变更 */
  'update:cleared': [cleared: boolean]
}>()

interface ControlAttrs {
  /** 控件 DOM 标识 */
  'id': string
  /** 无标题时的可读名称 */
  'aria-label': string | undefined
  /** 校验失败标记 */
  'aria-invalid': boolean | undefined
  /** 关联的错误与辅助提示标识 */
  'aria-describedby': string | undefined
}

interface Props {
  /** FormField 透传的无障碍控制属性 */
  control: ControlAttrs
  /** 驱动字段类型编码 */
  type: string
  /** 是否密钥字段 */
  secret: boolean
  /** 是否必填字段 */
  required: boolean
  /** 当前表单字段字符串值 */
  modelValue: string
  /** 已保存密钥等特殊情况的提示 */
  placeholder?: string
  /** 下拉选项列表，仅 SELECT 字段使用 */
  options?: { label: string, value: string }[]
  /** 是否允许清除已保存密钥 */
  canClearSecret: boolean
  /** 是否已勾选清除该密钥 */
  cleared: boolean
}

const { t } = useI18n()
</script>

<template>
  <div v-if="props.type === 'BOOLEAN'" class="row h-control gap-tight">
    <Switch
      v-bind="props.control"
      :model-value="props.modelValue === 'true'"
      @update:model-value="(v) => emit('update:modelValue', v ? 'true' : 'false')"
    />
    <span class="text-description-muted">{{ props.modelValue === 'true' ? t('common.yes') : t('common.no') }}</span>
  </div>
  <OptionSelect
    v-else-if="props.type === 'SELECT'"
    v-bind="props.control"
    :model-value="props.modelValue"
    :options="props.options"
    :placeholder="props.placeholder"
    :clearable="!props.required"
    class="w-full"
    @update:model-value="(v) => emit('update:modelValue', String(v ?? ''))"
  />
  <div v-else class="col gap-tight">
    <TextInput
      v-bind="props.control"
      :type="props.secret ? 'password' : 'text'"
      :inputmode="props.type === 'NUMBER' ? 'numeric' : undefined"
      :model-value="props.modelValue"
      :placeholder="props.placeholder"
      :disabled="props.cleared"
      @update:model-value="(v) => emit('update:modelValue', String(v ?? ''))"
      @blur="emit('blur')"
    />
    <LabeledCheckbox
      v-if="props.canClearSecret"
      :label="t('fields.clearSecret')"
      :model-value="props.cleared"
      @update:model-value="(v) => emit('update:cleared', v)"
    />
  </div>
</template>
