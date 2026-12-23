import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { RecycleBinResult } from '@panova/framework/service/api'
import { Eye, RotateCcw, Trash2 } from '@lucide/vue'
import { isRecycleBinRecyclable } from '@panova/framework/enums'
import { useAuthStore } from '@panova/framework/stores/auth'

/** 回收站表格行操作的回调集合 */
export interface RecycleBinRowActionOptions {
  /** 查看删除快照抽屉 */
  onInspect: (row: RecycleBinResult) => void
  /** 打开恢复二次确认弹窗 */
  onRestore: (row: RecycleBinResult) => void | Promise<void>
  /** 打开彻底删除二次确认弹窗 */
  onPurge: (row: RecycleBinResult) => void | Promise<void>
}

/**
 * 构建回收站列表的行操作：查看快照、恢复、彻底删除
 * 对应业务模块未装配或记录已非可恢复状态时禁用恢复与清理，并给出原因提示
 *
 * @param t 国际化函数
 * @param options 行操作回调
 * @returns 行操作配置数组
 */
export function createRecycleBinRowActions(
  t: I18nFn,
  options: RecycleBinRowActionOptions,
): DataTableRowAction<RecycleBinResult>[] {
  const authStore = useAuthStore()

  /**
   * 校验当前行是否允许执行恢复或彻底删除操作
   *
   * @param row 回收站记录
   * @returns 可操作返回 false，否则返回禁用原因文案
   */
  function findDisabledReason(row: RecycleBinResult): string | false {
    if (!isRecycleBinRecyclable(row.status)) {
      return t('page.system.recycleBin.notRecyclable')
    }
    if (!row.handlerAvailable) {
      return t('page.system.recycleBin.moduleUnavailable')
    }
    return false
  }

  return [
    {
      key: 'inspect',
      label: t('page.system.recycleBin.inspect'),
      icon: Eye,
      onClick: row => options.onInspect(row),
    },
    {
      key: 'restore',
      label: t('page.system.recycleBin.restore'),
      icon: RotateCcw,
      hidden: () => !authStore.hasPerm('sys:recycle-bin:restore'),
      disabled: findDisabledReason,
      onClick: row => options.onRestore(row),
    },
    {
      key: 'purge',
      label: t('page.system.recycleBin.purge'),
      icon: Trash2,
      destructive: true,
      hidden: () => !authStore.hasPerm('sys:recycle-bin:purge'),
      disabled: findDisabledReason,
      onClick: row => options.onPurge(row),
    },
  ]
}
