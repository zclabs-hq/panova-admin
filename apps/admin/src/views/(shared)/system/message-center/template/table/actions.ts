import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { MessageTemplateResult } from '@panova/framework/service/api'
import { CopyPlus, Eye, Pencil, Trash } from '@lucide/vue'
import { useAuthStore } from '@panova/framework/stores/auth'

/** 模板行操作的配置 */
export interface MessageTemplateRowActionOptions {
  /** 编辑模板，租户查看平台模板时只读 */
  onEdit: (row: MessageTemplateResult) => void
  /** 在预置模板所属场景中新建模板，初始内容取自预置模板 */
  onCreateFrom: (row: MessageTemplateResult) => void
  /** 打开删除确认 */
  onDelete: (row: MessageTemplateResult) => void
}

/**
 * 删除的禁用原因：只读、预置和被场景关联的模板不能删除
 *
 * @param t 翻译函数
 * @param row 当前模板
 * @returns 禁用原因，可以删除时返回 false
 */
function getDeleteDisabledReason(t: I18nFn, row: MessageTemplateResult): string | false {
  if (row.readonly)
    return t('page.system.messageTemplate.disabledReason.readonly')
  if (row.preset)
    return t('page.system.messageTemplate.disabledReason.preset')
  if (row.scenes.length > 0)
    return t('page.system.messageTemplate.disabledReason.inUse', { count: row.scenes.length })
  return false
}

/**
 * 模板行操作：本工作区的模板可编辑、删除，预置模板和被场景关联的不能删除，先在场景中取消关联；
 * 租户只能查看平台模板；新建模板时可用预置模板的内容作为初始内容
 *
 * @param t 翻译函数
 * @param options 各操作的回调
 * @returns 行操作配置
 */
export function createMessageTemplateRowActions(
  t: I18nFn,
  options: MessageTemplateRowActionOptions,
): DataTableRowAction<MessageTemplateResult>[] {
  const authStore = useAuthStore()

  return [
    {
      key: 'view',
      tip: t('common.view'),
      icon: Eye,
      hidden: row => !row.readonly,
      onClick: row => options.onEdit(row),
    },
    {
      key: 'edit',
      tip: t('common.edit'),
      icon: Pencil,
      hidden: row => row.readonly || !authStore.hasPerm('sys:message-template:update'),
      onClick: row => options.onEdit(row),
    },
    {
      key: 'create-from',
      tip: t('page.system.messageTemplate.createFrom'),
      icon: CopyPlus,
      // 只能从已绑定场景的预置模板复制
      hidden: row => !row.preset || row.scenes.length === 0 || !authStore.hasPerm('sys:message-template:create'),
      onClick: row => options.onCreateFrom(row),
    },
    {
      key: 'delete',
      tip: t('common.delete'),
      icon: Trash,
      destructive: true,
      hidden: () => !authStore.hasPerm('sys:message-template:delete'),
      disabled: row => getDeleteDisabledReason(t, row),
      onClick: row => options.onDelete(row),
    },
  ]
}
