import type {
  RoleAssignedUserResult,
  RoleUserSearchParams,
  SysRoleResult,
} from '@panova/framework/service/api'
import type { Ref } from 'vue'
import { useServerDataTable } from '@panova/framework/components/data-table'
import { invalidateTableInitializations } from '@panova/framework/composables/table-filter'
import { useDict } from '@panova/framework/composables/useDict'
import { TABLE_KEY } from '@panova/framework/constants'
import { DICT_TYPE, isRoleUserSourceManual, ROLE_USER_ASSIGN_TYPE } from '@panova/framework/enums'
import {
  fetchRoleUserPage,
  fetchRoleUsersAssign,
} from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { createRoleAssignUserColumns } from '../table/assign-user-columns'

interface Options {
  role: Ref<Nullable<SysRoleResult>>
}

/**
 * 角色已绑定用户表格：分页查询、搜索、手动解绑与批量绑定
 *
 * @param options 用户绑定表格需要的外部状态
 * @param options.role 左侧当前选中的角色，切换时表格重查并重置搜索条件
 * @returns 绑定用户表格、搜索状态与解绑/批量绑定方法
 */
export function useRoleUserAssign({ role }: Options) {
  const { t } = useI18n()

  const authStore = useAuthStore()

  /** 区分手动绑定与岗位派生的来源标签 */
  const sourceDict = useDict(DICT_TYPE.ROLE_USER_SOURCE_TYPE)

  /** 防止角色用户绑定请求重复提交 */
  const { state: submitting, setTrue: startSubmitting, setFalse: stopSubmitting } = useBoolean()

  /** 按语言和来源字典生成列表列 */
  const columns = computed(() => createRoleAssignUserColumns(t, { sourceDict }))

  const tableKey = TABLE_KEY.WORKSPACE_ROLE_ASSIGNED_USERS

  /** 当前角色已绑定用户的服务端分页表格 */
  const table = useServerDataTable<RoleAssignedUserResult, RoleUserSearchParams>({
    tableKey,
    queryKey: computed(() => [tableKey, role.value?.id ?? '']),
    fetchPage: (params, context) => fetchRoleUserPage(role.value?.id ?? '', params, context),
    defaultSearchParams: () => ({ keyword: '' }),
    columns,
    rowId: row => row.userId,
    enabled: computed(() => !!role.value),
  })

  // 切换角色时先重置搜索条件，不主动刷新；新的角色 id 会改变查询键，由表格自动发起一次查询
  watch(
    () => role.value?.id ?? '',
    () => {
      void table.reset({ refetch: false })
    },
    { flush: 'sync' },
  )

  /** 已绑定用户 ID 集合，用于候选列表去重 */
  const assignedUserIds = computed(
    () => new Set(table.data.value.map(user => String(user.userId))),
  )

  /** 重新请求当前角色已绑定的用户列表 */
  async function refresh() {
    await table.refresh()
  }

  /** 按关键字重新查询角色用户列表 */
  async function handleSearch() {
    await table.search()
  }

  /** 清空关键字和分页状态后重新查询 */
  async function handleReset() {
    await table.reset()
  }

  /**
   * 只调整其他用户的绑定时，当前会话的权限不变
   * @param userIds 本次绑定或解绑的用户
   */
  function refreshPermissions(userIds: string[]) {
    const currentUserId = authStore.userProfile?.id

    if (!currentUserId || userIds.includes(currentUserId))
      void invalidateTableInitializations()
  }

  /**
   * 解绑单个用户；只有手动绑定的记录能解绑，岗位派生的绑定提示不可操作
   *
   * @param user 要解除角色绑定的用户
   */
  async function unbindUser(user: RoleAssignedUserResult) {
    if (!role.value) {
      return
    }
    if (!isRoleUserSourceManual(user.sourceType)) {
      toast.warning(t('page.system.role.assignUserUnbindManualOnly'))
      return
    }
    startSubmitting()
    try {
      const userIds = [user.userId]

      await fetchRoleUsersAssign({
        roleId: role.value.id,
        userIds,
        type: ROLE_USER_ASSIGN_TYPE.UNBIND,
      })
      refreshPermissions(userIds)
      toast.success(t('common.deleteSuccess'))
      await refresh()
    }
    finally {
      stopSubmitting()
    }
  }

  /**
   * 批量把选中用户绑定到当前角色，成功后刷新绑定列表
   *
   * @param userIds 要批量处理的用户 ID
   */
  async function bindUsers(userIds: string[]) {
    if (!role.value || userIds.length === 0) {
      return
    }
    startSubmitting()
    try {
      const submittedIds = [...userIds]

      await fetchRoleUsersAssign({
        roleId: role.value.id,
        userIds: submittedIds,
        type: ROLE_USER_ASSIGN_TYPE.BIND,
      })
      refreshPermissions(submittedIds)
      toast.success(t('common.saveSuccess'))
      await refresh()
    }
    finally {
      stopSubmitting()
    }
  }

  return {
    ...table,
    submitting,
    assignedUserIds,
    sourceDict,
    refresh,
    handleSearch,
    handleReset,
    unbindUser,
    bindUsers,
  }
}
