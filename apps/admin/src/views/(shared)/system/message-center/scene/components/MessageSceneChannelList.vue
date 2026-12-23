<script setup lang="ts">
import type { MessageChannelOptionResult, MessageSceneChannelParams } from '@panova/framework/service/api'
import type { SelectOption } from '@panova/ui/components/ui-ext/select'
import { TriangleExclamationPoint } from '@lucide/vue'
import { LabeledCheckbox } from '@panova/framework/components/form'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, EXTERNAL_MESSAGE_CHANNELS, MESSAGE_CHANNEL } from '@panova/framework/enums'
import { OptionSelect } from '@panova/ui/components/ui-ext/select'
import { isPresent, toOptionalText } from '@panova/utils/value'
import { useI18n } from 'vue-i18n'

// 场景渠道列表：只列出当前工作区可开启的渠道，邮件和短信在开启后选择账号
defineOptions({ name: 'MessageSceneChannelList' })

const props = defineProps<Props>()

const emit = defineEmits<{
  /** 修改后的已开启渠道 */
  change: [channels: MessageSceneChannelParams[]]
}>()

interface Props {
  /** 当前工作区可开启的渠道 */
  available: MESSAGE_CHANNEL[]
  /** 已开启的渠道 */
  channels: MessageSceneChannelParams[]
  /** 平台配置的渠道账号 */
  accounts: MessageChannelOptionResult[]
  /** 短信账号校验错误，显示在短信一行 */
  smsError?: string
}

const { t } = useI18n()

/** 消息渠道字典 */
const channelDict = useDict(DICT_TYPE.MESSAGE_CHANNEL)

/**
 * 查找已开启的渠道配置
 *
 * @param channel 渠道
 * @returns 已开启时返回配置，否则为空
 */
function findChannel(channel: MESSAGE_CHANNEL) {
  return props.channels.find(item => item.channel === channel)
}

/**
 * 开启或关闭渠道，开启时邮件留空表示使用默认账号，短信预选默认账号
 *
 * @param channel 渠道
 * @param checked 是否开启
 */
function handleToggle(channel: MESSAGE_CHANNEL, checked: boolean) {
  if (!checked) {
    emit('change', props.channels.filter(item => item.channel !== channel))
    return
  }

  // 短信必须选账号，有默认账号时先选上
  const channelCode = channel === MESSAGE_CHANNEL.SMS
    ? props.accounts.find(item => item.channelType === channel && item.enabled && item.defaultFlag)?.code
    : undefined

  emit('change', [
    ...props.channels,
    { channel, channelCode },
  ])
}

/**
 * 修改渠道使用的账号
 *
 * @param channel 渠道
 * @param channelCode 账号编码，邮件留空表示默认账号
 */
function handleAccount(channel: MESSAGE_CHANNEL, channelCode: string) {
  emit('change', props.channels.map(item => item.channel === channel
    ? {
        channel,
        channelCode: toOptionalText(channelCode),
      }
    : item))
}

/**
 * 某渠道的账号下拉项，停用的账号不可选但保留显示
 *
 * @param channel 渠道
 * @returns 账号下拉项
 */
function accountOptions(channel: MESSAGE_CHANNEL): SelectOption<string>[] {
  return props.accounts
    .filter(item => item.channelType === channel)
    .map(item => ({
      label: item.name,
      value: item.code,
      hint: item.defaultFlag
        ? t('page.system.messageScene.channelForm.defaultAccount')
        : item.code,
      disabled: !item.enabled,
      searchText: `${item.name} ${item.code}`,
    }))
}

/**
 * 已选账号是否不存在或已停用
 *
 * @param channel 渠道
 * @returns 账号不可用时为 true
 */
function accountUnavailable(channel: MESSAGE_CHANNEL): boolean {
  const code = findChannel(channel)?.channelCode

  return isPresent(code) && !props.accounts.some(item => item.code === code && item.channelType === channel && item.enabled)
}
/**
 * 账号下拉框占位文字：短信必须选择账号，邮件和即时通讯渠道留空表示使用默认账号
 *
 * @param channel 渠道
 * @returns 占位文字
 */
function accountPlaceholder(channel: MESSAGE_CHANNEL): string {
  if (channel === MESSAGE_CHANNEL.SMS) {
    return t('fields.selectPlaceholder', {
      label: t('page.system.messageScene.channelForm.account'),
    })
  }
  if (channel === MESSAGE_CHANNEL.EMAIL) {
    return t('page.system.messageScene.channelForm.useDefault')
  }
  return t('page.system.messageScene.channelForm.useDefaultChannel', {
    channel: channelDict.label(channel),
  })
}
</script>

<template>
  <div class="col rounded-md border px-base">
    <p v-if="props.available.length === 0" class="py-tight text-description-muted">
      {{ t('page.system.messageScene.channelForm.noneAvailable') }}
    </p>
    <div
      v-for="channel in props.available"
      :key="channel"
      class="grid grid-cols-[8rem_minmax(0,1fr)] items-center gap-tight border-b py-tight last:border-b-0"
    >
      <LabeledCheckbox
        :label="channelDict.label(channel)"
        :model-value="findChannel(channel) != null"
        @update:model-value="(v) => handleToggle(channel, v)"
      />
      <div v-if="findChannel(channel) && EXTERNAL_MESSAGE_CHANNELS.includes(channel)" class="row-inline min-w-0 gap-tight">
        <OptionSelect
          class="w-60 max-w-full"
          :model-value="findChannel(channel)?.channelCode ?? ''"
          :options="accountOptions(channel)"
          :clearable="channel !== MESSAGE_CHANNEL.SMS"
          :placeholder="accountPlaceholder(channel)"
          :aria-label="t('page.system.messageScene.channelForm.account')"
          :aria-invalid="channel === MESSAGE_CHANNEL.SMS && props.smsError ? true : undefined"
          @update:model-value="(v) => handleAccount(channel, String(v ?? ''))"
        />
        <span v-if="channel === MESSAGE_CHANNEL.SMS && props.smsError" role="alert" class="row-inline gap-1 text-xs text-destructive">
          <TriangleExclamationPoint class="size-3" aria-hidden="true" />
          {{ props.smsError }}
        </span>
        <span v-if="accountUnavailable(channel)" class="row-inline gap-1 text-xs text-destructive">
          <TriangleExclamationPoint class="size-3" aria-hidden="true" />
          {{ t('page.system.messageScene.channelForm.accountUnavailable') }}
        </span>
      </div>
      <span v-else-if="channel === MESSAGE_CHANNEL.IN_APP" class="text-caption-muted">
        {{ t('page.system.messageScene.channelForm.inAppHint') }}
      </span>
    </div>
  </div>
</template>
