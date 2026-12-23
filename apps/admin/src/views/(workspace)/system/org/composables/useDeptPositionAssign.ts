import type { SysDeptTreeResult, SysOrgTreeResult, SysPositionResult } from '@panova/framework/service/api'
import type { TransferOption } from '@panova/ui/components/ui-ext/transfer'
import type { Ref } from 'vue'
import { invalidateTableInitializations } from '@panova/framework/composables/table-filter'
import { FETCH_ALL_PAGE_SIZE } from '@panova/framework/constants'
import { fetchDeptPositionAssign, fetchDeptPositionList, fetchPositionPage } from '@panova/framework/service/api'
import { toast } from '@panova/ui/lib/toast'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { computed, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'

interface UseDeptPositionAssignOptions {
  selectedOrg: Ref<Nullable<SysOrgTreeResult>>
  refreshDepartments: () => Promise<void>
}

/**
 * 部门-岗位分配流程：管理"为部门分配岗位"抽屉的打开 / 数据加载 / 提交
 *
 * @param options 当前选中组织与部门树刷新回调，提交成功后用来刷新表格
 * @returns 分配抽屉的开合状态、穿梭框数据与打开/关闭/提交方法
 */
export function useDeptPositionAssign(options: UseDeptPositionAssignOptions) {
  const { t } = useI18n()

  /** 分配抽屉的开关 */
  const { state: open, setTrue: showSheet, setFalse: hideSheet } = useBoolean()

  /** 切换部门时作废较早的岗位加载 */
  const { loading, run, invalidate } = useRaceGuard()

  /** 分配请求的提交状态 */
  const { state: submitting, setTrue: startSubmit, setFalse: stopSubmit } = useBoolean()

  /** 当前正在分配岗位的部门 */
  const selectedDept = ref<Nullable<SysDeptTreeResult>>(null)

  /** 已加载的全部可选岗位 */
  const positions = shallowRef<SysPositionResult[]>([])

  /** 当前穿梭框选中的岗位 ID */
  const selectedPositionIds = ref<string[]>([])

  /** 岗位转为穿梭框的名称、简称和说明 */
  const transferOptions = computed<TransferOption[]>(() =>
    positions.value.map(position => ({
      value: position.id,
      label: position.name,
      subLabel: position.abbr,
      description: [position.code, position.description].find(value => value != null && value.length > 0),
    })),
  )

  /** 拉取全部可选岗位列表（带缓存：已加载则跳过） */
  async function loadAllPositions() {
    if (positions.value.length > 0) {
      return
    }

    const positionPage = await fetchPositionPage({
      pageNo: 1,
      pageSize: FETCH_ALL_PAGE_SIZE,
      name: '',
      status: undefined,
    })

    positions.value = positionPage.data
  }

  // 已成功读取岗位关联的部门；读取失败时为空，保存前据此拦截，避免空集合清掉已有关联
  let loadedDeptId = ''

  /**
   * 打开分配抽屉；先开抽屉再并行加载数据，用户能立刻看到 loading 态
   *
   * @param dept 部门
   */
  async function handleOpenSheet(dept: SysDeptTreeResult) {
    selectedDept.value = dept
    selectedPositionIds.value = []
    loadedDeptId = ''
    showSheet()
    await run(async (isStale) => {
      // 同时获取全部岗位和当前部门已分配的岗位 ID，减少抽屉打开后的等待时间
      const [, deptPositions] = await Promise.all([
        loadAllPositions(),
        fetchDeptPositionList(dept.id),
      ])

      if (isStale()) {
        return
      }
      selectedPositionIds.value = deptPositions.items.map(position => position.positionId)
      selectedDept.value = { ...dept, version: deptPositions.version }
      loadedDeptId = dept.id
    })
  }

  /** 关闭抽屉并清空选中状态，避免下次打开残留上个部门的数据 */
  function handleCloseSheet() {
    invalidate()
    hideSheet()
    selectedDept.value = null
    selectedPositionIds.value = []
    loadedDeptId = ''
  }

  /** 提交部门与岗位的绑定关系，成功后关抽屉并刷新部门树 */
  async function handleSubmit() {
    const target = selectedDept.value

    if (!target || loading.value || submitting.value) {
      return
    }
    if (loadedDeptId !== target.id) {
      toast.warning(t('common.assignNotLoaded'))
      return
    }
    startSubmit()
    try {
      const version = await fetchDeptPositionAssign({
        deptId: target.id,
        positionIds: selectedPositionIds.value,
        version: target.version,
      })

      if (version !== target.version)
        void invalidateTableInitializations()
      toast.success(t('common.saveSuccess'))
      handleCloseSheet()
      await options.refreshDepartments()
    }
    finally {
      stopSubmit()
    }
  }

  return {
    open,
    loading,
    submitting,
    selectedDept,
    selectedOrg: options.selectedOrg,
    selectedPositionIds,
    transferOptions,
    handleOpenSheet,
    handleCloseSheet,
    handleSubmit,
  }
}
