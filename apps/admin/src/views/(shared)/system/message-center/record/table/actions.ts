import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { MessageResult } from '@panova/framework/service/api'
import { Ban, CalendarClock, ListChecks } from '@lucide/vue'
import { MESSAGE_CANCELABLE_STATUSES, MESSAGE_SOURCE_TYPE, MESSAGE_STATUS } from '@panova/framework/enums'
import { useAuthStore } from '@panova/framework/stores/auth'

/** 发送记录行操作的配置 */
export interface MessageRecordRowActionOptions {
  /** 查看投递明细 */
  onDeliveries: (row: MessageResult) => void
  /** 修改手动预约的发送时间 */
  onReschedule: (row: MessageResult) => void
  /** 取消发送 */
  onCancel: (row: MessageResult) => void
}

/**
 * 发送记录行操作：查看投递明细；手动预约到点前可以改发送时间；等待发送或等待处理的消息可以取消
 *
 * @param t 翻译函数
 * @param options 各操作的回调
 * @returns 行操作配置
 */
export function createMessageRecordRowActions(
  t: I18nFn,
  options: MessageRecordRowActionOptions,
): DataTableRowAction<MessageResult>[] {
  const authStore = useAuthStore()

  return [
    {
      key: 'deliveries',
      tip: t('page.system.messageRecord.deliveries.open'),
      icon: ListChecks,
      onClick: row => options.onDeliveries(row),
    },
    {
      key: 'reschedule',
      tip: t('page.system.messageRecord.reschedule'),
      icon: CalendarClock,
      // 业务消息的发送时间由业务决定，开始准备后也不能再改
      hidden: row => !row.writable || row.sourceType !== MESSAGE_SOURCE_TYPE.MANUAL
        || row.status !== MESSAGE_STATUS.SCHEDULED
        || !authStore.hasPerm('sys:message-record:send'),
      onClick: row => options.onReschedule(row),
    },
    {
      key: 'cancel',
      tip: t('page.system.messageRecord.cancel'),
      icon: Ban,
      destructive: true,
      // 已发出或已结束的消息无法取消
      hidden: row => !row.writable || !MESSAGE_CANCELABLE_STATUSES.includes(row.status) || !authStore.hasPerm('sys:message-record:cancel'),
      onClick: row => options.onCancel(row),
    },
  ]
}
