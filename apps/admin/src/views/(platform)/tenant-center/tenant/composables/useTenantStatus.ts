import type { ConfirmDialogContext } from '@panova/framework/components/form'
import type { CommonStatus } from '@panova/framework/enums'
import type { TenantResult } from '@panova/framework/service/api'
import { useConfirmAction, useStatusAction } from '@panova/framework/composables/table-page'
import { TENANT_STATUS } from '@panova/framework/enums'
import { fetchTenantUpdateStatus } from '@panova/framework/service/api'
import { toast } from '@panova/ui/lib/toast'
import { useI18n } from 'vue-i18n'
import {
  isTenantArchived,
  isTenantToggleStatus,
  toTenantStatus,
  toToggleStatus,
} from '../shared'

interface TenantStatusOptions {
  refreshList: () => Promise<void>
  refreshRecord: () => Promise<void>
}

interface TenantStatusAction {
  dialog: ConfirmDialogContext
  archiveDialog: ConfirmDialogContext
  handleOpenDialog: (row: TenantResult) => void
  handleOpenArchiveDialog: (row: TenantResult) => void
}

type TenantToggleRow = Omit<TenantResult, 'status'> & { status: CommonStatus }

/**
 * 启用和停用可以来回切；归档是一次性操作，确认后就不能恢复
 *
 * @param options 状态变更成功后的列表与详情刷新回调
 * @returns 启停和归档确认弹窗的状态与操作方法
 */
export function useTenantStatus(options: TenantStatusOptions): TenantStatusAction {
  const { t } = useI18n()

  /** 状态操作成功后同时刷新租户列表和当前详情 */
  async function refreshAll() {
    await Promise.all([
      options.refreshList(),
      options.refreshRecord(),
    ])
  }

  /** 租户启停的通用确认流程 */
  const statusAction = useStatusAction<TenantToggleRow>({
    api: (row, newStatus) => fetchTenantUpdateStatus(row.id, {
      status: toTenantStatus(newStatus),
    }),
    name: row => row.name,
    onSuccess: refreshAll,
  })

  /**
   * 已归档租户一律只读：命中时提示管理员，调用方据此中断后续操作
   *
   * @param row 目标租户行
   * @returns 已归档返回 true，表示应中断本次操作
   */
  function guardArchived(row: TenantResult): boolean {
    if (!isTenantArchived(row))
      return false

    toast.warning(t('page.system.tenant.archivedReadonly'))
    return true
  }

  // 归档的后果比停用重，必须使用单独的确认文案并携带版本号，不能和普通启停混在一起
  const archive = useConfirmAction<TenantResult>({
    api: row => fetchTenantUpdateStatus(row.id, {
      status: TENANT_STATUS.ARCHIVED,
      version: row.version,
    }),
    message: row => (row
      ? t('page.system.tenant.archiveConfirm', { name: row.name })
      : ''),
    beforeOpen: row => !guardArchived(row),
    successMessage: () => t('page.system.tenant.archiveSuccess'),
    onSuccess: refreshAll,
  })

  /**
   * 启停切换入口：归档租户和非启停状态直接拦下，不弹确认框
   *
   * @param row 要修改状态的租户
   */
  function handleOpenDialog(row: TenantResult) {
    if (guardArchived(row))
      return

    const status = row.status

    if (!isTenantToggleStatus(status))
      return

    const toggleRow: TenantToggleRow = {
      ...row,
      status: toToggleStatus(status),
    }

    statusAction.handleOpenDialog(toggleRow)
  }

  return {
    dialog: statusAction.dialog,
    archiveDialog: archive.dialog,
    handleOpenDialog,
    handleOpenArchiveDialog: archive.handleOpenDialog,
  }
}
