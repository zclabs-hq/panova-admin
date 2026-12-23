import type { SysDeptTreeResult, SysOrgTreeResult } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import { useDataTable } from '@panova/framework/components/data-table'
import { useDict } from '@panova/framework/composables/useDict'
import { TABLE_KEY } from '@panova/framework/constants'
import { DICT_TYPE } from '@panova/framework/enums'
import { fetchDeptTree } from '@panova/framework/service/api'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { filterTree } from '@panova/utils/tree'
import { computed, ref, shallowRef, watch, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { createDeptColumns } from '../table/columns'

/**
 * 当前组织下的部门树表格数据与表格实例
 *
 * @param selectedOrg 左侧当前选中的组织；切换后重新获取部门树，并清空勾选和分页
 * @returns 表格实例、部门树数据与刷新方法
 */
export function useDeptTable(selectedOrg: Ref<Nullable<SysOrgTreeResult>>) {
  const { t } = useI18n()

  /** 只让最新部门树请求回写表格 */
  const { loading: tableLoading, run, invalidate } = useRaceGuard()

  /** 当前组织的部门树行数据 */
  const deptTreeRows = shallowRef<SysDeptTreeResult[]>([])

  /** 部门启停状态字典 */
  const statusDict = useDict(DICT_TYPE.COMMON_STATUS)

  /** 部门表格的列定义 */
  const columns = computed(() => createDeptColumns(t, statusDict))

  /** 部门工具栏搜索词 */
  const keyword = ref('')

  /** 保留匹配部门及其上级 */
  const filteredDeptTree = computed(() => {
    const term = keyword.value.trim().toLowerCase()

    return term
      ? filterTree(deptTreeRows.value, row => row.name.toLowerCase().includes(term) || row.code.toLowerCase().includes(term))
      : deptTreeRows.value
  })

  /** 树形部门表格及列布局 */
  const deptTable = useDataTable<SysDeptTreeResult>({
    tableKey: TABLE_KEY.WORKSPACE_ORG_DEPARTMENTS,
    data: filteredDeptTree,
    columns,
    rowCount: computed(() => filteredDeptTree.value.length),
    rowId: row => row.id,
    getSubRows: row => row.children,
    initialExpanded: true,
    autoResetExpanded: false,
    initialColumnPinning: {
      end: ['actions'],
    },
  })

  // 切换组织后重新获取部门树，并清空勾选和分页，避免保留上一个组织的选择
  watchEffect(() => {
    void loadDeptTreeByOrg(selectedOrg.value?.id ?? '')
    deptTable.clearRowSelection()
    deptTable.resetPagination()
  })

  watch(filteredDeptTree, () => {
    deptTable.resetPagination()
    deptTable.expanded.value = true
  })

  /** 重新拉取当前组织的部门树 */
  async function refresh() {
    await loadDeptTreeByOrg(selectedOrg.value?.id ?? '')
  }

  /**
   * 按组织 id 拉取部门树并默认展开全部节点；orgId 为空则直接清空表格
   *
   * @param orgId 目标组织 ID
   */
  async function loadDeptTreeByOrg(orgId: string) {
    if (!orgId) {
      // 组织清空时忽略尚未返回的请求，并清空表格
      invalidate()
      deptTreeRows.value = []
      return
    }

    await run(async (isStale) => {
      const rows = await fetchDeptTree({ orgId })

      if (isStale()) {
        return
      }
      deptTreeRows.value = rows
    })
  }

  return {
    ...deptTable,
    data: deptTreeRows,
    loading: tableLoading,
    statusDict,
    keyword,
    refresh,
  }
}
