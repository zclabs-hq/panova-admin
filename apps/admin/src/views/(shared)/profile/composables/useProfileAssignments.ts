import type { SysUserOrgResult, SysUserPositionResult } from '@panova/framework/service/api'
import type { ComputedRef } from 'vue'
import { isEnabled } from '@panova/framework/enums'
import {
  fetchUserOrgList,
  fetchUserOrgSetPrimary,
  fetchUserPositionList,
  fetchUserPositionSetPrimary,
} from '@panova/framework/service/api'
import { useAuthStore } from '@panova/framework/stores/auth'
import { toast } from '@panova/ui/lib/toast'
import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { findPrimaryOrg, groupPositionsByDept } from '../shared'

/** 组织、岗位两个查询的缓存 key 都按 userId 区分，切换账号后不会读到上一个人的缓存 */
const profileAssignmentKeys = {
  all: ['profile'],
  orgs: (userId: string) => [...profileAssignmentKeys.all, 'orgs', userId],
  positions: (userId: string) => [...profileAssignmentKeys.all, 'positions', userId],
}

interface SetPrimaryPositionParams {
  positionId: string
  deptId: string
}

/**
 * 当前用户的部门、岗位和默认归属切换
 *
 * @param userId 当前登录用户 id，为空串时不发起查询
 * @returns 部门与岗位列表、加载状态和默认归属切换方法
 */
export function useProfileAssignments(userId: ComputedRef<string>) {
  const { t } = useI18n()

  /** 切换主归属后使对应列表重新查询 */
  const queryClient = useQueryClient()

  /** 从当前用户上下文读取部门归属 */
  const authStore = useAuthStore()

  /** 当前用户的组织归属查询 */
  const orgQuery = useQuery({
    queryKey: computed(() => profileAssignmentKeys.orgs(userId.value)),
    queryFn: () => fetchUserOrgList(userId.value),
    enabled: computed(() => !!userId.value),
  })

  /** 当前用户的岗位归属查询 */
  const positionQuery = useQuery({
    queryKey: computed(() => profileAssignmentKeys.positions(userId.value)),
    queryFn: () => fetchUserPositionList(userId.value),
    enabled: computed(() => !!userId.value),
  })

  /** 查询完成后的组织归属列表 */
  const orgs = computed<SysUserOrgResult[]>(() => orgQuery.data.value ?? [])

  // 部门只读，直接取登录时 `/me/context` 写入 store 的当前用户部门
  // 不调用需要管理权限的按用户查询接口
  const depts = computed(() => authStore.depts)

  /** 查询完成后的岗位归属列表 */
  const positions = computed<SysUserPositionResult[]>(() => positionQuery.data.value ?? [])

  /** 按部门保序分组的岗位 */
  const positionGroups = computed(() => groupPositionsByDept(positions.value))

  /** 当前用户的默认组织 */
  const primaryOrg = computed(() => findPrimaryOrg(orgs.value))

  /** 设置默认组织并刷新组织列表 */
  const setPrimaryOrgMutation = useMutation({
    mutationFn: (orgId: string) => fetchUserOrgSetPrimary(orgId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: profileAssignmentKeys.orgs(userId.value),
      })
      toast.success(t('page.profile.primaryOrgSaveSuccess'))
    },
  })

  /** 设置指定部门的主岗位并刷新岗位列表 */
  const setPrimaryPositionMutation = useMutation({
    mutationFn: ({ positionId, deptId }: SetPrimaryPositionParams) =>
      fetchUserPositionSetPrimary(positionId, deptId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: profileAssignmentKeys.positions(userId.value),
      })
      toast.success(t('page.profile.primaryPositionSaveSuccess'))
    },
  })

  /**
   * 切换默认组织；目标已是默认组织或上次请求尚未完成时，忽略本次操作
   *
   * @param orgId 目标组织 ID
   */
  function handleSetPrimaryOrg(orgId: string) {
    if (primaryOrg.value?.orgId === orgId || setPrimaryOrgMutation.isPending.value) {
      return
    }
    setPrimaryOrgMutation.mutate(orgId)
  }

  /**
   * 切换指定部门下的主岗位；同一岗位可能挂在多个部门下，所以要同时用两个 id 定位
   *
   * @param positionId 目标岗位 id
   * @param deptId 岗位所在部门 id
   */
  function handleSetPrimaryPosition(positionId: string, deptId: string) {
    const current = positions.value.find(
      item => item.positionId === positionId && item.deptId === deptId,
    )

    if (!current || isEnabled(current.primaryFlag) || setPrimaryPositionMutation.isPending.value) {
      return
    }
    setPrimaryPositionMutation.mutate({ positionId, deptId })
  }

  return {
    orgs,
    depts,
    positions,
    positionGroups,
    primaryOrg,
    orgLoading: orgQuery.isLoading,
    positionLoading: positionQuery.isLoading,
    setPrimaryOrgPending: setPrimaryOrgMutation.isPending,
    setPrimaryPositionPending: setPrimaryPositionMutation.isPending,
    handleSetPrimaryOrg,
    handleSetPrimaryPosition,
  }
}

export type UseProfileAssignmentsReturn = ReturnType<typeof useProfileAssignments>
