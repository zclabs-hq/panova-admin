import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { MessageSceneResult } from '@panova/framework/service/api'
import { Pencil, RotateCcw } from '@lucide/vue'
import { useAuthStore } from '@panova/framework/stores/auth'

/** 场景行操作的配置 */
export interface MessageSceneRowActionOptions {
  /** 编辑场景 */
  onEdit: (row: MessageSceneResult) => void
  /** 恢复默认 */
  onRestore: (row: MessageSceneResult) => void
}

/**
 * 场景行操作，含编辑和恢复默认；没有修改过的场景不显示恢复默认
 *
 * @param t 翻译函数
 * @param options 各操作的回调
 * @returns 行操作配置
 */
export function createMessageSceneRowActions(
  t: I18nFn,
  options: MessageSceneRowActionOptions,
): DataTableRowAction<MessageSceneResult>[] {
  const authStore = useAuthStore()

  return [
    {
      key: 'edit',
      tip: t('common.edit'),
      icon: Pencil,
      hidden: () => !authStore.hasPerm('sys:message-scene:update'),
      onClick: row => options.onEdit(row),
    },
    {
      key: 'restore',
      tip: t('common.resetDefaults'),
      icon: RotateCcw,
      // 没改过的场景已是默认配置
      hidden: row => !row.customized || !authStore.hasPerm('sys:message-scene:restore'),
      onClick: row => options.onRestore(row),
    },
  ]
}
