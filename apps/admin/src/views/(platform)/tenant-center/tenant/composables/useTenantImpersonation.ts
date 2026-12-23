import type { ImpersonationSessionResult } from '@panova/framework/service/api'
import { useServerDataTable } from '@panova/framework/components/data-table'
import { useConfirmAction } from '@panova/framework/composables/table-page'
import { useDict } from '@panova/framework/composables/useDict'
import { TABLE_KEY } from '@panova/framework/constants'
import { DICT_TYPE } from '@panova/framework/enums'
import { fetchImpersonationPage, fetchImpersonationRevoke } from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { getUserDisplayName } from '@panova/utils/display'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { createImpersonationRowActions } from '../table/impersonation-actions'
import { createImpersonationColumns } from '../table/impersonation-columns'

interface Options {
  tenantId: () => string | undefined
}

/**
 * 当前租户的代入记录与强制结束流程
 *
 * @param options 提供当前选中租户 id 的取值函数
 * @returns 身份代入记录表格、强制结束确认弹窗和行操作
 */
export function useTenantImpersonation(options: Options) {
  const { t } = useI18n()

  /** 代入记录查询权限 */
  const authStore = useAuthStore()

  /** 代入状态字典 */
  const statusDict = useDict(DICT_TYPE.IMPERSONATION_STATUS)

  /** 代入会话列表列定义 */
  const columns = computed(() => createImpersonationColumns(t, statusDict))

  // 按当前租户 id 分页拉取代入记录，未选中租户或无权查看时不发起请求
  const table = useServerDataTable<ImpersonationSessionResult, Record<string, never>>({
    tableKey: TABLE_KEY.PLATFORM_TENANT_IMPERSONATION_SESSIONS,
    queryKey: computed(() => [
      TABLE_KEY.PLATFORM_TENANT_IMPERSONATION_SESSIONS,
      options.tenantId() ?? '',
    ]),
    fetchPage: (params, context) => fetchImpersonationPage(
      {
        ...params,
        targetTenantId: options.tenantId(),
      },
      context,
    ),
    defaultSearchParams: () => ({}),
    columns,

    enabled: computed(() => Boolean(options.tenantId()) && authStore.hasPerm('platform:impersonate:page')),
  })

  /** 撤销代入会话的确认和请求流程 */
  const revoke = useConfirmAction<ImpersonationSessionResult>({
    api: row => fetchImpersonationRevoke(row.id),
    message: row => t('page.system.tenant.impersonation.revokeConfirm', {
      name: getUserDisplayName({ realName: row?.targetRealName, account: row?.targetAccount }),
    }),
    successMessage: () => t('page.system.tenant.impersonation.revokeSuccess'),
    onSuccess: () => table.refresh(),
  })

  /** 按当前权限和状态显示的行操作 */
  const rowActions = computed(() => createImpersonationRowActions(t, {
    onRevoke: revoke.handleOpenDialog,
  }))

  return { table, revoke, rowActions }
}
