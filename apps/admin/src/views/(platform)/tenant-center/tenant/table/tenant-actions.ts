import type { DataTableRowAction } from '@panova/framework/components/data-table'
import type { I18nFn } from '@panova/framework/locales'
import type { TenantResult } from '@panova/framework/service/api'
import { Archive, Eye, LogIn, Power, PowerOff, Trash } from '@lucide/vue'
import { TENANT_STATUS } from '@panova/framework/enums'
import { useAuthStore } from '@panova/framework/stores/auth'
import { isTenantArchived } from '../shared'

/** 租户列表行操作的回调 */
export interface TenantRowActionOptions {
  /** 查看租户详情 */
  onView: (row: TenantResult) => void
  /** 代入租户管理员登录 */
  onImpersonate: (row: TenantResult) => void
  /** 切换租户启停状态 */
  onStatusChange: (row: TenantResult) => void
  /** 归档租户 */
  onArchive: (row: TenantResult) => void
  /** 删除租户 */
  onDelete: (row: TenantResult) => void
}

/**
 * 租户行操作：代入登录带文字，查看、启停、归档和删除只显示图标
 * 停用或归档的租户不能代入，已归档租户只读，相应操作置灰，保持各行按钮位置一致
 *
 * @param t i18n 翻译函数
 * @param options 各操作的回调集合
 * @returns 行操作配置列表
 */
export function createTenantRowActions(
  t: I18nFn,
  options: TenantRowActionOptions,
): DataTableRowAction<TenantResult>[] {
  const authStore = useAuthStore()

  /** 当前身份没有启停权限时隐藏启停和归档 */
  const hideStatus = () => !authStore.hasPerm('sys:tenant:status')

  return [
    {
      key: 'impersonate',
      label: t('page.system.tenant.impersonate'),
      icon: LogIn,
      // 列表行代入需先读取聚合详情获取业主摘要，再发起代入；租户停用或归档后成员无法进入工作区
      hidden: () => !authStore.hasPerm('platform:impersonate:start') || !authStore.hasPerm('sys:tenant:detail'),
      disabled: row => row.status !== TENANT_STATUS.ACTIVE && t('page.system.tenant.disabledReason.notEnabled'),
      onClick: row => options.onImpersonate(row),
    },
    {
      key: 'view',
      tip: t('common.view'),
      icon: Eye,
      // 进入详情可查看并编辑租户资料，需同时具备详情与编辑权限
      hidden: () => !authStore.hasPerm('sys:tenant:detail') || !authStore.hasPerm('sys:tenant:update'),
      onClick: row => options.onView(row),
    },
    // 启用与停用按当前状态互斥，只占一个位置；已归档租户显示置灰的启用
    {
      key: 'toggleStatus',
      tip: t('common.enabled'),
      icon: Power,
      hidden: row => hideStatus() || row.status === TENANT_STATUS.ACTIVE,
      disabled: row => isTenantArchived(row) && t('page.system.tenant.disabledReason.archived'),
      onClick: row => options.onStatusChange(row),
    },
    {
      key: 'toggleStatusOff',
      tip: t('common.disabled'),
      icon: PowerOff,
      hidden: row => hideStatus() || row.status !== TENANT_STATUS.ACTIVE,
      onClick: row => options.onStatusChange(row),
    },
    {
      key: 'archive',
      tip: t('page.system.tenant.status.archived'),
      icon: Archive,
      hidden: hideStatus,
      disabled: row => isTenantArchived(row) && t('page.system.tenant.disabledReason.archived'),
      onClick: row => options.onArchive(row),
    },
    {
      key: 'delete',
      tip: t('common.delete'),
      icon: Trash,
      destructive: true,
      separator: true,
      hidden: () => !authStore.hasPerm('sys:tenant:delete'),
      onClick: row => options.onDelete(row),
    },
  ]
}
