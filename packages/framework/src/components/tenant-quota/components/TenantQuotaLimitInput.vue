<script setup lang="ts">
import type { SelectOption, SelectOptionValue } from '@panova/ui/components/ui-ext/select'
import type { TenantQuotaField } from '../types'
import { TENANT_QUOTA_TYPE } from '@panova/framework/enums'
import { InputGroupSelect, InputGroupTextInput } from '@panova/ui/components/ui-ext/input-group'
import { InputGroup, InputGroupAddon } from '@panova/ui/components/ui/input-group'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { STORAGE_UNITS } from '../utils/quota-values'

// 单项配额的限额输入框：根据配额类型展示数值输入、存储单位选择器或固定单位后缀
defineOptions({ name: 'TenantQuotaLimitInput' })

const props = withDefaults(defineProps<{
  /** 配额项目定义 */
  field: TenantQuotaField
  /** 控件 DOM ID */
  inputId: string
  /** 关联标题元素 ID */
  labelledBy: string
  /** 错误提示元素 ID，存在时标记无效状态 */
  errorId?: string
  /** 输入框当前展示的数值 */
  modelValue: string | number
  /** 存储额度的显示单位 */
  storageUnit: keyof typeof STORAGE_UNITS
  /** 是否禁用输入 */
  disabled?: boolean
}>(), {
  disabled: false,
})

const emit = defineEmits<{
  /** 更新输入框数值 */
  'update:modelValue': [value: string | number]
  /** 切换存储显示单位 */
  'update:storageUnit': [value: keyof typeof STORAGE_UNITS]
}>()

const { t } = useI18n()

/** 存储单位下拉选项 */
const storageUnitOptions: SelectOption[] = Object.keys(STORAGE_UNITS).map(unit => ({ value: unit, label: unit }))

/** 当前项目是否为按字节计量的文件存储配额 */
const isStorage = computed(() => props.field.code === TENANT_QUOTA_TYPE.FILE_STORAGE_BYTES)

/**
 * 同步切换后的存储单位，仅接受预定义的单位键
 *
 * @param value 下拉选中的单位值
 */
function handleStorageUnitChange(value: SelectOptionValue | '') {
  if (value === 'GiB' || value === 'MiB')
    emit('update:storageUnit', value)
}
</script>

<template>
  <InputGroup>
    <InputGroupTextInput
      :id="props.inputId"
      :aria-labelledby="props.labelledBy"
      :aria-invalid="props.errorId ? true : undefined"
      :aria-describedby="props.errorId"
      type="number"
      :model-value="props.modelValue"
      :disabled="props.disabled"
      :min="0"
      :step="isStorage ? 'any' : 1"
      :clearable="false"
      input-class="text-right"
      @update:model-value="value => emit('update:modelValue', value)"
    />
    <InputGroupSelect
      v-if="isStorage"
      :model-value="props.storageUnit"
      variant="field"
      :clearable="false"
      :options="storageUnitOptions"
      :disabled="props.disabled"
      :aria-label="t('tenantQuota.storageUnit')"
      @update:model-value="handleStorageUnitChange"
    />
    <InputGroupAddon v-else-if="props.field.unitKey" align="inline-end">
      {{ t(props.field.unitKey) }}
    </InputGroupAddon>
  </InputGroup>
</template>
