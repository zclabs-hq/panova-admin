import type { SysDeptTreeResult, SysOrgTreeResult } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import type { DeptFormValues } from '../shared/dept-form'
import type { CascadeStatusExtras } from './useCascadeStatus'
import { useDeleteAction, useFormAction } from '@panova/framework/composables/table-page'
import { fetchDeptById, fetchDeptCreate, fetchDeptDelete, fetchDeptDisableImpact, fetchDeptEnableImpact, fetchDeptUpdate } from '@panova/framework/service/api'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { buildDeptUpdateParams } from '../shared/dept-form'
import { createDeptRowActions } from '../table/actions'
import { useCascadeStatus } from './useCascadeStatus'
import { useDeptPositionAssign } from './useDeptPositionAssign'

interface UseDeptOperateOptions {
  selectedOrg: Ref<Nullable<SysOrgTreeResult>>
  refreshDepartments: () => Promise<void>
}

/**
 * 部门的新增、编辑、删除和岗位分配
 *
 * @param options 当前组织和刷新部门树的方法
 * @returns 部门表单抽屉、删除确认、岗位分配和行操作
 */
export function useDeptOperate(options: UseDeptOperateOptions) {
  const { t } = useI18n()

  // 部门新增/编辑抽屉，提交成功后刷新部门树
  const form = useFormAction<SysDeptTreeResult, DeptFormValues, CascadeStatusExtras>({
    create: value => fetchDeptCreate(value),
    update: (row, value, extras) => fetchDeptUpdate({
      ...buildDeptUpdateParams(row, value),
      cascade: extras.cascade ?? false,
    }),
    onSuccess: () => options.refreshDepartments(),
  })

  // 停用部门时必须确认一并停用启用的下级，启用时可选择是否一并启用停用的下级
  const cascadeStatus = useCascadeStatus({
    form,
    describeImpact: async (row, enabling) => {
      const { childDeptCount: count } = enabling
        ? await fetchDeptEnableImpact(row.id)
        : await fetchDeptDisableImpact(row.id)

      if (count === 0) {
        return null
      }
      return enabling
        ? t('page.system.org.cascadeEnableChildDepts', { name: row.name, count })
        : t('page.system.org.cascadeDisableChildDepts', { name: row.name, count })
    },
  })

  // 部门删除动作，删除成功后刷新部门树
  const remove = useDeleteAction<SysDeptTreeResult>({
    api: fetchDeptDelete,
    onSuccess: () => options.refreshDepartments(),
    message: row => t('common.deleteConfirm', {
      target: t('common.entity.dept'),
      name: row?.name ?? '',
    }),
  })

  /** 部门岗位分配弹层流程 */
  const positionAssign = useDeptPositionAssign({
    selectedOrg: options.selectedOrg,
    refreshDepartments: options.refreshDepartments,
  })

  /** 在当前组织下新增顶级部门；未选组织时不打开弹层 */
  function handleOpenCreateDeptSheet() {
    if (!options.selectedOrg.value) {
      return
    }
    form.handleOpenCreateSheet()
  }

  /**
   * 打开部门岗位分配侧边弹层
   *
   * @param row 要分配岗位的部门
   */
  function handleOpenAssignPositionSheet(row: SysDeptTreeResult) {
    void positionAssign.handleOpenSheet(row)
  }

  /**
   * 编辑前重新读取详情，提交时带上最新版本号
   *
   * @param row 要编辑的部门
   */
  async function handleEdit(row: SysDeptTreeResult) {
    await form.handleOpenEditSheetAfterFetch(
      () => fetchDeptById(row.id),
      detail => form.handleOpenEditSheet(detail),
    )
  }

  /** 按部门状态生成行操作 */
  const rowActions = computed(() =>
    createDeptRowActions(t, {
      onCreateChild: row => form.handleOpenCreateSheet(row),
      onEdit: handleEdit,
      onAssignPosition: handleOpenAssignPositionSheet,
      onDelete: remove.handleOpenDialog,
    }),
  )

  return {
    form,
    cascadeStatus,
    remove,
    positionAssign,
    rowActions,
    handleOpenCreateDeptSheet,
    handleOpenAssignPositionSheet,
  }
}
