import type { SysPositionResult, SysRoleResult } from '@panova/framework/service/api'
import type { TransferOptionValue } from '@panova/ui/components/ui-ext/transfer'
import { invalidateTableInitializations } from '@panova/framework/composables/table-filter'
import { FETCH_ALL_PAGE_SIZE } from '@panova/framework/constants'
import { COMMON_STATUS } from '@panova/framework/enums'
import {
  fetchPositionRoleAssign,
  fetchPositionRoleList,
  fetchRoleList,
} from '@panova/framework/service/api'
import { toastRequestError } from '@panova/framework/service/request-toast'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { computed, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * 岗位-角色分配流程：管理"为岗位分配角色"抽屉开关、目标岗位、角色数据加载与提交
 *
 * @returns 抽屉开关、目标岗位、穿梭框数据与打开/关闭/提交方法
 */
export function usePositionRoleAssign() {
  const { t } = useI18n()

  /** 角色分配抽屉开关 */
  const { state: open, setTrue: showSheet, setFalse: hideSheet } = useBoolean()

  /** 当前正在分配角色的岗位 */
  const row = shallowRef<Nullable<SysPositionResult>>(null)

  /** 只让最新角色加载写回选项 */
  const { loading, run, invalidate } = useRaceGuard()

  /** 提交中禁止重复保存 */
  const { state: submitting, setTrue: startSubmit, setFalse: stopSubmit } = useBoolean()

  /** 岗位可分配的角色列表 */
  const roles = shallowRef<SysRoleResult[]>([])

  /** 当前选中的角色 ID */
  const selectedRoleIds = ref<string[]>([])

  /** 拉取全部可选角色列表（仅启用状态），首次加载后缓存复用 */
  async function loadAllRoles() {
    if (roles.value.length > 0) {
      return
    }

    const rolePage = await fetchRoleList({
      pageNo: 1,
      pageSize: FETCH_ALL_PAGE_SIZE,
      name: '',
      code: '',
      status: `${COMMON_STATUS.ENABLED}`,
    })

    roles.value = rolePage.data
  }

  // 已成功读取授权的岗位；读取失败时为空，保存前据此拦截，避免空集合清掉已有授权
  let loadedPositionId = ''

  /**
   * 并行加载"全部角色"与"当前岗位已分配角色"，统一控制 loading 状态
   *
   * @param positionId 目标岗位 ID
   */
  async function loadRoleAssignment(positionId: string) {
    selectedRoleIds.value = []
    loadedPositionId = ''
    await run(async (isStale) => {
      try {
        const [, positionRoles] = await Promise.all([
          loadAllRoles(),
          fetchPositionRoleList(positionId),
        ])

        if (isStale()) {
          return
        }
        selectedRoleIds.value = positionRoles.items.map(role => role.roleId)
        if (row.value) {
          row.value = { ...row.value, version: positionRoles.version }
        }
        loadedPositionId = positionId
      }
      catch (error) {
        if (!isStale()) {
          toastRequestError(error)
        }
      }
    })
  }

  /**
   * 记下目标岗位、打开角色分配抽屉并加载角色列表与当前绑定关系
   *
   * @param target 要分配角色的岗位
   */
  function handleOpenSheet(target: SysPositionResult) {
    row.value = target
    showSheet()
    void loadRoleAssignment(target.id)
  }

  /** 关闭角色分配抽屉，作废未完成的加载并清空选中状态 */
  function handleCloseSheet() {
    if (submitting.value) {
      return
    }
    invalidate()
    hideSheet()
    selectedRoleIds.value = []
    loadedPositionId = ''
    row.value = null
  }

  /**
   * 同步穿梭框当前选中的角色 ID 列表
   *
   * @param values 穿梭框回传的选中值
   */
  function handleSelectChange(values: TransferOptionValue[]) {
    selectedRoleIds.value = values.map(String)
  }

  /** 提交当前岗位的角色绑定关系，成功后自动关闭抽屉 */
  async function handleSubmit() {
    const target = row.value

    if (!target || loading.value || submitting.value) {
      return
    }
    if (loadedPositionId !== target.id) {
      toast.warning(t('common.assignNotLoaded'))
      return
    }
    startSubmit()
    try {
      const version = await fetchPositionRoleAssign({
        positionId: target.id,
        roleIds: selectedRoleIds.value,
        version: target.version,
      })

      if (version !== target.version)
        void invalidateTableInitializations()
      toast.success(t('common.saveSuccess'))
      hideSheet()
      selectedRoleIds.value = []
      loadedPositionId = ''
      row.value = null
    }
    finally {
      stopSubmit()
    }
  }

  /** 角色列表转换后的穿梭框选项 */
  const transferOptions = computed(() =>
    roles.value.map(role => ({
      value: role.id,
      label: role.name,
      subLabel: role.code,
      description: role.description,
    })),
  )

  return {
    open,
    row,
    loading,
    submitting,
    selectedRoleIds,
    transferOptions,
    handleOpenSheet,
    handleCloseSheet,
    handleSelectChange,
    handleSubmit,
  }
}

export type UsePositionRoleAssignReturn = ReturnType<typeof usePositionRoleAssign>
