import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { CommonStatus } from '@panova/framework/enums'
import type { I18nFn } from '@panova/framework/locales'
import type { MessageChannelResult } from '@panova/framework/service/api'
import { Pencil, Star, Trash } from '@lucide/vue'
import { createStatusToggleActions } from '@panova/framework/components/data-table'
import { isEnabled } from '@panova/framework/enums'
import { useAuthStore } from '@panova/framework/stores/auth'

/** 渠道账号行操作的回调 */
export interface MessageChannelRowActionOptions {
  /** 打开编辑抽屉 */
  onEdit: (row: MessageChannelResult) => void | Promise<void>
  /** 打开设为默认确认弹窗 */
  onSetDefault: (row: MessageChannelResult) => void
  /** 打开删除确认弹窗 */
  onDelete: (row: MessageChannelResult) => void | Promise<void>
  /** 打开状态切换确认，next 为目标状态 */
  onStatusChange: (row: MessageChannelResult, next: CommonStatus) => void
}

/**
 * 默认账号不能停用和删除，前端置灰，后端同样拒绝
 *
 * @param row 渠道账号
 * @returns 是否为默认账号
 */
function isDefaultAccount(row: MessageChannelResult): boolean {
  return row.isDefault === 1
}

/**
 * 设为默认的禁用原因：账号停用或驱动不可用时不能设为默认
 *
 * @param t i18n 翻译函数
 * @param row 当前行
 * @returns 禁用原因，可以设为默认时返回 false
 */
function getSetDefaultDisabledReason(t: I18nFn, row: MessageChannelResult): string | false {
  if (!isEnabled(row.status))
    return t('dataTable.disabledReason.enableFirst')
  if (!row.providerAvailable)
    return t('page.system.messageChannel.providerUnavailable')
  return false
}

/**
 * 渠道账号行内操作：设为默认、启停、编辑、删除
 *
 * @param t i18n 翻译函数
 * @param options 各操作的回调
 * @returns 行操作配置
 */
export function createMessageChannelRowActions(
  t: I18nFn,
  options: MessageChannelRowActionOptions,
): DataTableRowAction<MessageChannelResult>[] {
  const authStore = useAuthStore()

  return [
    {
      key: 'edit',
      tip: t('common.edit'),
      icon: Pencil,
      hidden: () => !authStore.hasPerm('sys:message-channel:update'),
      onClick: row => options.onEdit(row),
    },
    ...createStatusToggleActions<MessageChannelResult>({
      t,
      onChange: options.onStatusChange,
      hidden: () => !authStore.hasPerm('sys:message-channel:update'),
      disabled: row => isDefaultAccount(row) && t('dataTable.disabledReason.defaultItem'),
    }),
    {
      key: 'setDefault',
      tip: t('page.system.messageChannel.setDefault'),
      icon: Star,
      // 已是默认的行不显示，状态列已标出默认
      hidden: row => !authStore.hasPerm('sys:message-channel:update') || isDefaultAccount(row),
      disabled: row => getSetDefaultDisabledReason(t, row),
      onClick: row => options.onSetDefault(row),
    },
    {
      key: 'delete',
      tip: t('common.delete'),
      icon: Trash,
      destructive: true,
      hidden: () => !authStore.hasPerm('sys:message-channel:delete'),
      disabled: row => isDefaultAccount(row) && t('dataTable.disabledReason.defaultItem'),
      onClick: row => options.onDelete(row),
    },
  ]
}
