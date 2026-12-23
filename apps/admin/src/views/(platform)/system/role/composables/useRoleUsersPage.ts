import type { RoleAssignedUserResult, RoleUserSearchParams, SysRoleResult } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import { useServerDataTable } from '@panova/framework/components/data-table'
import { TABLE_KEY } from '@panova/framework/constants'
import { fetchRoleUserPage } from '@panova/framework/service/api'
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { createRoleUserColumns } from '../table/user-columns'

interface Options {
  role: Ref<Nullish<SysRoleResult>>
}

/**
 * 平台角色已授权用户只读分页列表
 *
 * @param options 当前选中的角色；角色变化后表格会自动重新查询
 * @returns 已授权用户表格的状态和操作方法
 */
export function useRoleUsersPage(options: Options) {
  const { t } = useI18n()

  /** 已授权用户的列定义 */
  const columns = computed(() => createRoleUserColumns(t))

  const tableKey = TABLE_KEY.PLATFORM_ROLE_AUTHORIZED_USERS

  // 按当前角色 id 分页拉取授权用户，未选中角色时不发起请求
  const table = useServerDataTable<RoleAssignedUserResult, RoleUserSearchParams>({
    tableKey,
    queryKey: computed(() => [tableKey, options.role.value?.id ?? '']),
    fetchPage: (params, context) => fetchRoleUserPage(
      options.role.value?.id ?? '',
      params,
      context,
    ),
    defaultSearchParams: () => ({ keyword: '' }),
    columns,
    rowId: row => row.userId,
    enabled: computed(() => Boolean(options.role.value?.id)),
  })

  // 切换角色时清掉上一角色的搜索条件；新的角色 id 会改变查询键，由表格自动发起一次查询
  watch(
    () => options.role.value?.id ?? '',
    () => {
      void table.reset({ refetch: false })
    },
    { flush: 'sync' },
  )

  return { table }
}

export type UseRoleUsersPageReturn = ReturnType<typeof useRoleUsersPage>
