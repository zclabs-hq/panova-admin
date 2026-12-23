import type { TenantUserProfileResult, TenantUserRow, TenantUserSearchParams } from '@panova/framework/service/api'
import type { TenantUserSearchField } from '../table/tenant-user-field-search'
import { useServerDataTable } from '@panova/framework/components/data-table'
import { useDeleteAction, useStatusAction } from '@panova/framework/composables/table-page'
import { useDict } from '@panova/framework/composables/useDict'
import { TABLE_KEY } from '@panova/framework/constants'
import { DICT_TYPE } from '@panova/framework/enums'
import {
  fetchTenantUserPage,
  fetchTenantUserRemove,
  fetchTenantUserResetPassword,
  fetchTenantUserUpdateStatus,
} from '@panova/framework/service/api'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useUserResetPassword } from '@/views/(shared)/system/user'
import { getMemberName } from '../shared'
import { createTenantUserRowActions } from '../table/tenant-user-actions'
import { createTenantUserColumns } from '../table/tenant-user-columns'
import { useTenantUserAdd } from './useTenantUserAdd'
import { useTenantUserImpersonate } from './useTenantUserImpersonate'

interface UseTenantUserTabOptions {
  tenantId: () => Nullish<string>
  isActive: () => boolean
  canView: () => boolean
}

/**
 * 这里显示的是“成员在当前租户中是否可用”，不是该账号在整个平台的停用状态
 *
 * @param row 后端返回的成员档案行
 * @returns 以成员状态作为展示状态的表格行
 */
function toTenantUserRow(row: TenantUserProfileResult): TenantUserRow {
  return { ...row, status: row.memberStatus }
}

/**
 * 成员表只查当前选中的租户，并支持代入登录、启停和移出租户
 *
 * @param options 提供当前租户 id 与成员页签是否激活的取值函数
 * @returns 成员表格及加入、代入、重置密码、启停、移出各流程
 */
export function useTenantUserTab(options: UseTenantUserTabOptions) {
  const { t } = useI18n()

  /** 成员状态字典文案 */
  const statusDict = useDict(DICT_TYPE.COMMON_STATUS)

  /** 租户成员代入弹窗流程 */
  const impersonate = useTenantUserImpersonate()

  /** 当前用于搜索成员的字段 */
  const searchField = ref<TenantUserSearchField>('account')

  /** 当前搜索字段的输入值 */
  const searchValue = ref('')

  /** 租户成员列表列定义 */
  const columns = computed(() => createTenantUserColumns(t, statusDict))

  /** 按当前租户和页签状态查询成员 */
  const table = useServerDataTable<TenantUserRow, TenantUserSearchParams>({
    tableKey: TABLE_KEY.PLATFORM_TENANT_MEMBERS,
    // 缓存必须带租户 ID，避免切换租户时短暂显示上一租户的成员
    queryKey: computed<readonly unknown[]>(() => [
      TABLE_KEY.PLATFORM_TENANT_MEMBERS,
      options.tenantId(),
    ]),
    // 租户由当前页面决定，不使用搜索表单中的租户条件，避免查询错误租户
    fetchPage: async (params, context) => {
      const page = await fetchTenantUserPage(
        { ...params, tenantId: options.tenantId() ?? '' },
        context,
      )

      return {
        ...page,
        data: page.data.map(toTenantUserRow),
      }
    },
    defaultSearchParams: () => ({
      account: '',
      nickname: '',
      realName: '',
      phone: '',
      status: '',
    }),
    columns,

    // 未选择租户、未打开成员页签或缺少查看权限时，不提前请求成员数据
    enabled: computed(() => Boolean(options.tenantId()) && options.isActive() && options.canView()),
  })

  /** 加入现有账号的弹窗流程 */
  const add = useTenantUserAdd({
    tenantId: options.tenantId,
    onSuccess: async () => {
      await table.refresh()
    },
  })

  /** 一次性密码重置确认流程；凭据全局唯一，重置会影响该账号在平台和所有租户的登录，路径参数是成员关系 ID */
  const resetPassword = useUserResetPassword<TenantUserRow>({
    reset: (row, newPassword) => fetchTenantUserResetPassword({ id: row.id, newPassword }),
    confirmMessage: row => t('page.system.tenant.userTable.resetPasswordConfirm', {
      name: getMemberName(row),
    }),
  })

  /** 移出租户的确认和请求流程 */
  const remove = useDeleteAction<TenantUserRow>({
    api: fetchTenantUserRemove,
    message: row => t('page.system.tenant.userTable.removeConfirm', {
      name: row
        ? getMemberName(row)
        : '',
    }),
    onSuccess: async () => {
      await table.refresh()
    },
  })

  /** 成员启停的确认和请求流程 */
  const status = useStatusAction<TenantUserRow>({
    api: (row, newStatus) => fetchTenantUserUpdateStatus(row.id, newStatus),
    name: getMemberName,
    onSuccess: async () => {
      await table.refresh()
    },
  })

  /** 按当前成员状态显示的行操作 */
  const rowActions = computed(() => createTenantUserRowActions(t, {
    onImpersonate: impersonate.openForUser,
    onResetPassword: resetPassword.handleOpenDialog,
    onRemove: remove.handleOpenDialog,
    onStatusChange: status.handleOpenDialog,
  }))

  /** 清空成员搜索控件，并恢复表格默认查询条件 */
  async function resetSearch() {
    searchField.value = 'account'
    searchValue.value = ''
    await table.reset()
  }

  // 页签未激活、缺少查看权限或租户为空时只重置状态，不触发已禁用的自动请求
  watch(
    () => options.tenantId(),
    (tenantId) => {
      searchField.value = 'account'
      searchValue.value = ''
      void table.reset({ refetch: Boolean(tenantId) && options.isActive() && options.canView() })
    },
    { flush: 'sync' },
  )

  return {
    table,
    statusDict,
    searchField,
    searchValue,
    resetSearch,
    add,
    resetPassword,
    remove,
    status,
    rowActions,
    impersonate,
  }
}

export type UseTenantUserTabReturn = ReturnType<typeof useTenantUserTab>
