import type { PositionSearchParams, SysPositionResult } from '@panova/framework/service/api'
import type { PositionFormValues } from '../shared'
import { selectionColumn } from '@panova/framework/components/data-table'
import { invalidateTableInitializations } from '@panova/framework/composables/table-filter'
import { useTablePage } from '@panova/framework/composables/table-page'
import { useDict } from '@panova/framework/composables/useDict'
import { TABLE_KEY } from '@panova/framework/constants'
import { DICT_TYPE } from '@panova/framework/enums'
import { withVersion } from '@panova/framework/lib/version'
import {
  fetchPositionById,
  fetchPositionCreate,
  fetchPositionDelete,
  fetchPositionPage,
  fetchPositionUpdate,
} from '@panova/framework/service/api'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { buildPositionCreateParams, buildPositionUpdateParams } from '../shared'
import { createPositionRowActions } from '../table/actions'
import { createPositionColumns } from '../table/columns'
import { usePositionRoleAssign } from './usePositionRoleAssign'

/**
 * 岗位页：表格，含新增、编辑、启停、删除和角色分配
 *
 * @returns 岗位表格、角色分配弹窗和行操作
 */
export function usePositionPage() {
  const { t } = useI18n()

  /** 岗位状态字典选项 */
  const statusDict = useDict(DICT_TYPE.COMMON_STATUS)

  /** 选择列与岗位业务列 */
  const columns = computed(() => [
    selectionColumn<SysPositionResult>(),
    ...createPositionColumns(t, statusDict),
  ])

  /** 岗位分页、表单、启停和删除流程 */
  const page = useTablePage<SysPositionResult, PositionFormValues, PositionSearchParams>({
    table: {
      tableKey: TABLE_KEY.WORKSPACE_POSITION,
      fetchPage: fetchPositionPage,
      columns,
      defaultSearchParams: () => ({ name: '', status: '' }),
      tableFilter: 'custom',
    },
    form: {
      create: value => fetchPositionCreate(buildPositionCreateParams(value)),
      update: async (row, value) => {
        const params = buildPositionUpdateParams(row, value)

        await fetchPositionUpdate(params)
        if (params.status !== row.status)
          void invalidateTableInitializations()
      },
    },
    remove: {
      api: fetchPositionDelete,
      onSuccess: invalidateTableInitializations,
      message: row => t('common.deleteConfirm', {
        target: t('common.entity.position'),
        name: row?.name ?? '',
      }),
      selectedMessage: count => t('common.batchDeleteConfirm', {
        count,
        target: t('common.entityBatch.positions'),
      }),
    },
    status: {
      // 后端没有独立的状态切换接口，复用更新接口
      api: (row, newStatus) => fetchPositionUpdate({
        ...withVersion(row),
        name: row.name,
        code: row.code,
        status: newStatus,
      }),
      name: row => row.name,
      onSuccess: invalidateTableInitializations,
    },
  })

  /** 岗位角色分配流程与抽屉状态 */
  const roleAssign = usePositionRoleAssign()

  /**
   * 编辑前重新读取详情，提交时带上最新版本号
   *
   * @param row 要编辑的岗位
   */
  async function handleEdit(row: SysPositionResult) {
    await page.form.handleOpenEditSheetAfterFetch(
      () => fetchPositionById(row.id),
      detail => page.form.handleOpenEditSheet(detail),
    )
  }

  return {
    page,
    statusDict,
    roleAssign,
    rowActions: createPositionRowActions(t, {
      onEdit: handleEdit,
      onAssignRole: roleAssign.handleOpenSheet,
      onDelete: page.remove.handleOpenDialog,
      onStatusChange: page.status.handleOpenDialog,
    }),
  }
}

export type UsePositionPageReturn = ReturnType<typeof usePositionPage>
