import type { MESSAGE_CHANNEL } from '@panova/framework/enums'
import type { MessageDeliveryResult, MessageResult } from '@panova/framework/service/api'
import { useConfirmAction } from '@panova/framework/composables/table-page'
import { useQueryPagination } from '@panova/framework/composables/useQueryPagination'
import { SEARCH_DEBOUNCE_MS } from '@panova/framework/constants'
import { MESSAGE_DELIVERY_STATUS } from '@panova/framework/enums'
import { fetchMessageDeliveryAddress, fetchMessageDeliveryPage, fetchMessageDeliveryRetry, fetchMessageDeliveryStats } from '@panova/framework/service/api'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { toOptionalText } from '@panova/utils/value'
import { keepPreviousData, useQuery } from '@tanstack/vue-query'
import { refDebounced } from '@vueuse/core'
import { computed, ref, shallowReactive, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * 失败的投递可以重试：重新生成内容后再次发送
 *
 * @param row 投递
 * @returns 可以重试时为 true
 */
export function canRetryDelivery(row: MessageDeliveryResult): boolean {
  return row.status === MESSAGE_DELIVERY_STATUS.FAILED
}

/**
 * 投递明细抽屉：每个接收人一行，可按接收人搜索、按渠道和状态筛选、只看异常并分页，打开时才查询；
 * 统计单独查询，不受筛选影响；失败的投递可以重试，有权限时可以查看完整地址
 *
 * @param onChanged 投递状态变化后刷新发送记录列表
 * @returns 抽屉状态、当前消息、筛选、明细、统计、已查看的完整地址和处理操作
 */
export function useMessageDeliveries(onChanged?: () => void) {
  const { t } = useI18n()

  /** 抽屉开关 */
  const { state: open, setTrue: showSheet, setFalse: hideSheet } = useBoolean()

  /** 查看的消息；关闭后保留，避免关闭动画期间内容清空 */
  const message = shallowRef<Nullable<MessageResult>>(null)

  /** 输入中的接收人关键字 */
  const keyword = ref('')

  /** 停止输入后才用于查询的关键字 */
  const searchKeyword = refDebounced(keyword, SEARCH_DEBOUNCE_MS)

  /** 渠道筛选，空字符串表示全部 */
  const channel = ref<'' | MESSAGE_CHANNEL>('')

  /** 投递状态筛选，空字符串表示全部 */
  const status = ref<'' | MESSAGE_DELIVERY_STATUS>('')

  /** 只看异常；与状态筛选互斥，避免两者叠加后没有结果 */
  const { state: abnormal, setValue: setAbnormalValue } = useBoolean()

  /** 页码，换关键字或筛选后回到第一页 */
  const paging = useQueryPagination([
    searchKeyword,
    channel,
    status,
    abnormal,
  ])

  /** 查看中的消息 ID */
  const messageId = computed(() => message.value?.id ?? '')

  /** 抽屉打开且选了消息时才查询 */
  const enabled = computed(() => open.value && message.value != null)

  /** 按接收人分页的投递明细 */
  const query = useQuery({
    queryKey: computed(() => [
      'message-deliveries',
      messageId.value,
      'page',
      searchKeyword.value.trim(),
      channel.value,
      status.value,
      abnormal.value,
      paging.pageNo.value,
      paging.pageSize.value,
    ]),
    queryFn: ({ signal }) => fetchMessageDeliveryPage(messageId.value, {
      pageNo: paging.pageNo.value,
      pageSize: paging.pageSize.value,
      keyword: toOptionalText(searchKeyword.value),
      channel: channel.value ? channel.value : undefined,
      status: status.value ? status.value : undefined,
      abnormal: abnormal.value ? true : undefined,
    }, { signal }),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 0,
  })

  /** 投递统计，不受筛选影响 */
  const statsQuery = useQuery({
    queryKey: computed(() => [
      'message-deliveries',
      messageId.value,
      'stats',
    ]),
    queryFn: ({ signal }) => fetchMessageDeliveryStats(messageId.value, { signal }),
    enabled,
    staleTime: 0,
  })

  /** 已查看的完整地址，键为投递 ID；换一条消息时清空 */
  const fullAddresses = shallowReactive(new Map<string, string>())

  /** 正在读取完整地址的投递 ID */
  const addressLoadingId = ref('')

  /** 手动刷新明细和统计 */
  async function refresh() {
    await Promise.all([
      query.refetch(),
      statsQuery.refetch(),
    ])
  }

  /** 处理成功后刷新明细、统计和列表 */
  async function afterChange() {
    await refresh()
    onChanged?.()
  }

  /**
   * 修改接收人关键字，停止输入后才查询
   *
   * @param value 关键字
   */
  function setKeyword(value: string) {
    keyword.value = value
  }

  /**
   * 修改渠道筛选
   *
   * @param value 渠道，空字符串表示全部
   */
  function setChannel(value: '' | MESSAGE_CHANNEL) {
    channel.value = value
  }

  /**
   * 修改投递状态筛选，选择具体状态时取消只看异常
   *
   * @param value 状态，空字符串表示全部
   */
  function setStatus(value: '' | MESSAGE_DELIVERY_STATUS) {
    status.value = value
    if (value !== '')
      setAbnormalValue(false)
  }

  /**
   * 切换只看异常，打开时清除状态筛选
   *
   * @param value 是否只看异常
   */
  function setAbnormal(value: boolean) {
    setAbnormalValue(value)
    if (value)
      status.value = ''
  }

  /**
   * 打开某条消息的投递明细
   *
   * @param row 发送记录
   */
  function handleOpenSheet(row: MessageResult) {
    message.value = row
    keyword.value = ''
    channel.value = ''
    status.value = ''
    setAbnormalValue(false)
    fullAddresses.clear()
    paging.reset()
    showSheet()
  }

  /**
   * 切换显示完整地址或脱敏值，每次查看都向后端读取，由后端记入操作日志
   *
   * @param row 投递
   */
  async function toggleAddress(row: MessageDeliveryResult) {
    if (fullAddresses.has(row.id)) {
      fullAddresses.delete(row.id)
      return
    }
    addressLoadingId.value = row.id
    try {
      const result = await fetchMessageDeliveryAddress(messageId.value, row.id)

      fullAddresses.set(row.id, result.value)
    }
    finally {
      addressLoadingId.value = ''
    }
  }

  /** 重试：重新生成内容后再次发送 */
  const retry = useConfirmAction<MessageDeliveryResult>({
    api: row => fetchMessageDeliveryRetry(message.value?.id ?? '', row.id),
    message: () => t('page.system.messageRecord.deliveries.retryConfirm'),
    beforeOpen: row => message.value?.writable === true && canRetryDelivery(row),
    successMessage: () => t('page.system.messageRecord.deliveries.retrySuccess'),
    onSuccess: afterChange,
  })

  return {
    open,
    handleCloseSheet: hideSheet,
    message,
    keyword,
    setKeyword,
    channel,
    setChannel,
    status,
    setStatus,
    abnormal,
    setAbnormal,
    rows: computed(() => query.data.value?.data ?? []),
    loading: computed(() => query.isFetching.value || statsQuery.isFetching.value),
    stats: computed(() => statsQuery.data.value),
    pageState: paging.stateOf(query.data),
    handlePageChange: paging.handlePageChange,
    handlePageSizeChange: paging.handlePageSizeChange,
    refresh,
    handleOpenSheet,
    retry,
    fullAddresses,
    addressLoadingId,
    toggleAddress,
  }
}

export type UseMessageDeliveriesReturn = ReturnType<typeof useMessageDeliveries>
