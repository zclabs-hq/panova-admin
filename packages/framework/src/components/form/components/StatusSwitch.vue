<script setup lang="ts">
import type { CommonStatus } from '@panova/framework/enums'
import { COMMON_STATUS, toCommonStatus } from '@panova/framework/enums'
import { Switch } from '@panova/ui/components/ui/switch'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

// 启用停用开关：绑定 0/1 状态值，旁边显示当前状态文字
defineOptions({ name: 'StatusSwitch', inheritAttrs: false })

const props = withDefaults(defineProps<Props>(), {
  disabled: false,
})

/** 将开关操作转回业务使用的 0/1 状态值 */
const emit = defineEmits<{
  /** 用户选择后的业务状态值 */
  'update:modelValue': [value: CommonStatus]
}>()

interface Props {
  /** 状态值为 0 或 1；没有值时按停用处理 */
  modelValue: CommonStatus | undefined
  /** 启用状态的文字；不传时使用通用文案 */
  onLabel?: string
  /** 停用状态的文字；不传时使用通用文案 */
  offLabel?: string
  /** 禁止切换当前状态 */
  disabled?: boolean
}

const { t } = useI18n()

/** Switch 的布尔状态与后端 0/1 状态双向转换 */
const checked = computed({
  get: () => props.modelValue === COMMON_STATUS.ENABLED,
  set: (next: boolean) => emit('update:modelValue', toCommonStatus(next)),
})

/** 根据当前启停值显示对应状态名称 */
const labelText = computed(() =>
  checked.value
    ? props.onLabel ?? t('common.enabled')
    : props.offLabel ?? t('common.disabled'),
)
</script>

<template>
  <div class="row h-control gap-tight">
    <Switch v-bind="$attrs" v-model="checked" :disabled="props.disabled" />
    <span class="text-description-muted">{{ labelText }}</span>
  </div>
</template>
