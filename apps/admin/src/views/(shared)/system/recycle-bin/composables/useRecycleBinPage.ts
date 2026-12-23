import type { TableKey } from '@panova/framework/constants'
import type {
  RecycleBinResult,
  RecycleBinSearchParams,
} from '@panova/framework/service/api'
import { useServerDataTable } from '@panova/framework/components/data-table'
import { useConfirmAction } from '@panova/framework/composables/table-page'
import { useDict } from '@panova/framework/composables/useDict'
import { DICT_TYPE, RECYCLE_BIN_STATUS } from '@panova/framework/enums'
import {
  fetchRecycleBinPage,
  fetchRecycleBinPurge,
  fetchRecycleBinRestore,
  fetchRecycleBinTypes,
} from '@panova/framework/service/api'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { canOperateRecycleBin, formatRecycleBinTarget, toRecycleBinPageParams } from '../shared'
import { createRecycleBinRowActions } from '../table/actions'
import { createRecycleBinColumns } from '../table/columns'

/** 回收站共享页面的入口配置 */
export interface UseRecycleBinPageOptions {
  /** 平台与租户各自独立的表格列布局标识 */
  tableKey: TableKey
}

/**
 * 回收站页面逻辑：分页查询、业务类型筛选、快照预览抽屉，以及恢复与彻底删除的二次确认
 *
 * @param options 页面入口配置
 * @returns 表格、筛选项、抽屉状态、确认流与行操作
 */
export function useRecycleBinPage(options: UseRecycleBinPageOptions) {
  const { t } = useI18n()

  /** 回收站状态字典 */
  const statusDict = useDict(DICT_TYPE.RECYCLE_BIN_STATUS)

  /** 当前工作区已装配的业务类型列表查询 */
  const bizTypesQuery = useQuery({
    queryKey: ['recycle-bin', 'types'],
    queryFn: ({ signal }) => fetchRecycleBinTypes({ signal }),
  })

  /** 业务类型下拉筛选选项 */
  const bizTypeOptions = computed(() => (bizTypesQuery.data.value ?? []).map(entry => ({
    label: entry.label,
    value: entry.bizType,
  })))

  /** 状态下拉筛选选项 */
  const statusOptions = statusDict.options

  /** 快照预览抽屉开关 */
  const {
    state: snapshotSheetOpen,
    setTrue: showSnapshotSheet,
    setFalse: hideSnapshotSheet,
  } = useBoolean()

  /** 当前预览的回收站记录 */
  const activeRecord = ref<Nullable<RecycleBinResult>>(null)

  /** 表格列定义 */
  const columns = computed(() => createRecycleBinColumns(t))

  /** 服务端分页表格，默认只查询可恢复状态的记录 */
  const table = useServerDataTable<RecycleBinResult, RecycleBinSearchParams>({
    tableKey: options.tableKey,
    fetchPage: (params, context) => fetchRecycleBinPage(toRecycleBinPageParams(params), context),
    defaultSearchParams: () => ({
      bizType: '',
      keyword: '',
      status: `${RECYCLE_BIN_STATUS.RECYCLABLE}`,
    }),
    columns,
    showIndex: false,
  })

  /** 恢复记录的二次确认流程 */
  const restore = useConfirmAction<RecycleBinResult>({
    api: row => fetchRecycleBinRestore(row.id),
    message: row => t('page.system.recycleBin.restoreConfirm', {
      target: row
        ? formatRecycleBinTarget(row)
        : '',
    }),
    beforeOpen: canOperateRecycleBin,
    successMessage: () => t('page.system.recycleBin.restoreSuccess'),
    onSuccess: () => table.refresh(),
  })

  /** 彻底删除记录的二次确认流程 */
  const purge = useConfirmAction<RecycleBinResult>({
    api: row => fetchRecycleBinPurge(row.id),
    message: row => t('page.system.recycleBin.purgeConfirm', {
      target: row
        ? formatRecycleBinTarget(row)
        : '',
    }),
    beforeOpen: canOperateRecycleBin,
    successMessage: () => t('page.system.recycleBin.purgeSuccess'),
    onSuccess: () => table.refresh(),
  })

  /**
   * 打开删除快照预览抽屉
   *
   * @param row 选中的回收站记录
   */
  function handleOpenSnapshotSheet(row: RecycleBinResult) {
    activeRecord.value = row
    showSnapshotSheet()
  }

  /**
   * 同步快照抽屉打开状态，关闭时清空当前记录
   *
   * @param open 目标开关状态
   */
  function handleSnapshotSheetOpenChange(open: boolean) {
    if (open) {
      showSnapshotSheet()
      return
    }
    hideSnapshotSheet()
    activeRecord.value = null
  }

  /** 行操作配置 */
  const rowActions = computed(() => createRecycleBinRowActions(t, {
    onInspect: handleOpenSnapshotSheet,
    onRestore: restore.handleOpenDialog,
    onPurge: purge.handleOpenDialog,
  }))

  return {
    table,
    statusDict,
    statusOptions,
    bizTypeOptions,
    snapshotSheetOpen,
    activeRecord,
    handleSnapshotSheetOpenChange,
    restore,
    purge,
    rowActions,
  }
}

export type UseRecycleBinPageReturn = ReturnType<typeof useRecycleBinPage>
