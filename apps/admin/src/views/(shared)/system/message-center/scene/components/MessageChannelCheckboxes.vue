<script setup lang="ts">
import type { MESSAGE_CHANNEL } from '@panova/framework/enums'
import { LabeledCheckbox } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, MESSAGE_CHANNELS } from '@panova/framework/enums'

// 消息渠道勾选组：手动发送、公告提醒、公告催办和模板测试共用；勾选结果始终按渠道的固定顺序排列
defineOptions({ name: 'MessageChannelCheckboxes' })

const props = withDefaults(defineProps<Props>(), {
  channels: () => MESSAGE_CHANNELS,
  available: undefined,
  unavailableHint: undefined,
  disabled: false,
})

const emit = defineEmits<{
  /** 新的已选渠道，按固定顺序排列 */
  'update:modelValue': [value: MESSAGE_CHANNEL[]]
}>()

interface Props {
  /** 已选渠道 */
  modelValue: MESSAGE_CHANNEL[]
  /** 显示的渠道，默认全部 */
  channels?: readonly MESSAGE_CHANNEL[]
  /** 当前可以勾选的渠道，不传时显示的渠道都可勾选 */
  available?: readonly MESSAGE_CHANNEL[]
  /** 不可勾选的渠道悬停时的说明 */
  unavailableHint?: string
  /** 整组禁用 */
  disabled?: boolean
}

/** 消息渠道字典 */
const channelDict = useDict(DICT_TYPE.MESSAGE_CHANNEL)

/**
 * 渠道当前能否勾选
 *
 * @param channel 渠道
 * @returns 可以勾选时为 true
 */
function isAvailable(channel: MESSAGE_CHANNEL): boolean {
  return props.available == null || props.available.includes(channel)
}

/**
 * 勾选或取消一个渠道
 *
 * @param channel 渠道
 * @param checked 是否勾选
 */
function handleToggle(channel: MESSAGE_CHANNEL, checked: boolean) {
  emit('update:modelValue', props.channels.filter(item => item === channel
    ? checked
    : props.modelValue.includes(item)))
}
</script>

<template>
  <div class="row flex-wrap gap-x-base gap-y-tight">
    <LabeledCheckbox
      v-for="channel in props.channels"
      :key="channel"
      :title="isAvailable(channel) ? undefined : props.unavailableHint"
      :label="channelDict.label(channel)"
      :model-value="props.modelValue.includes(channel)"
      :disabled="props.disabled || !isAvailable(channel)"
      @update:model-value="(value) => handleToggle(channel, value)"
    />
  </div>
</template>
