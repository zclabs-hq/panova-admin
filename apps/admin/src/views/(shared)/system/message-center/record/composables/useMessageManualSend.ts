import type { ManualSendForm } from '../shared/manual-form'
import { MESSAGE_CHANNEL } from '@panova/framework/enums'
import { fetchMessageManualSend, fetchMessageManualSendOptions } from '@panova/framework/service/api'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { usableSceneChannels } from '../../scene'
import { toManualSendParams } from '../shared/manual-form'

/**
 * 手动发送抽屉：打开时读取 system.manual 的渠道和工作区的人员候选，提交后保存为一条消息
 *
 * @param onSent 发送成功后刷新列表
 * @returns 抽屉状态、场景、候选和提交方法
 */
export function useMessageManualSend(onSent: () => Promise<void> | void) {
  const { t } = useI18n()

  /** 抽屉开关 */
  const { state: open, setTrue: showSheet, setFalse: hideSheet } = useBoolean()

  /** 提交中 */
  const { state: submitting, setTrue: startSubmit, setFalse: stopSubmit } = useBoolean()

  /** 手动发送场景、人员候选和渠道账号一次读取，切换登录身份后失效 */
  const optionsQuery = useQuery({
    queryKey: computed(() => ['message-manual', 'options']),
    queryFn: ({ signal }) => fetchMessageManualSendOptions({ signal }),
    enabled: open,
    staleTime: 0,
  })

  /** 手动发送场景，未返回前为空 */
  const scene = computed(() => optionsQuery.data.value?.scene ?? null)

  /** 可以勾选的渠道；场景停用时为空 */
  const channels = computed(() => usableSceneChannels(scene.value))

  /** 启用的短信账号，默认账号在前 */
  const smsAccounts = computed(() => (optionsQuery.data.value?.channels ?? [])
    .filter(account => account.channelType === MESSAGE_CHANNEL.SMS && account.enabled)
    .toSorted((a, b) => Number(b.defaultFlag) - Number(a.defaultFlag)))

  /** 短信账号下拉选项 */
  const smsAccountOptions = computed(() => smsAccounts.value
    .map(account => ({ label: `${account.name}（${account.code}）`, value: account.code })))

  /** 推荐的短信账号：场景绑定的账号，没有时取默认账号 */
  const recommendedSmsAccount = computed(() =>
    scene.value?.channels.find(item => item.channel === MESSAGE_CHANNEL.SMS)?.channelCode
    ?? smsAccounts.value[0]?.code
    ?? '')

  /** 选项加载中 */
  const optionsLoading = computed(() => optionsQuery.isFetching.value)

  /**
   * 提交手动发送，成功后关闭抽屉并刷新列表
   *
   * @param value 表单值
   */
  async function handleSubmit(value: ManualSendForm) {
    startSubmit()
    try {
      await fetchMessageManualSend(toManualSendParams(value))
      toast.success(value.sendAt
        ? t('page.system.messageRecord.manual.scheduled')
        : t('page.system.messageRecord.manual.sent'))
      hideSheet()
      await onSent()
    }
    finally {
      stopSubmit()
    }
  }

  return {
    open,
    handleOpenSheet: showSheet,
    handleCloseSheet: hideSheet,
    submitting,
    scene,
    channels,
    smsAccountOptions,
    optionsLoading,
    recommendedSmsAccount,
    receiverOptions: computed(() => optionsQuery.data.value?.receivers),
    handleSubmit,
  }
}

export type UseMessageManualSendReturn = ReturnType<typeof useMessageManualSend>
