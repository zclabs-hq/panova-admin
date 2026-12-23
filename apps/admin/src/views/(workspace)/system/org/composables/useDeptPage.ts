import type { SysOrgTreeResult } from '@panova/framework/service/api'
import type { Ref } from 'vue'
import { useDeptOperate } from './useDeptOperate'
import { useDeptTable } from './useDeptTable'

interface UseDeptPageOptions {
  selectedOrg: Ref<Nullable<SysOrgTreeResult>>
}

/**
 * 部门区域：表格数据与增删改/岗位分配组合，共享当前选中组织
 *
 * @param options 当前选中的组织；切换组织时部门表会重新查询
 * @returns 部门表格、增删改和岗位分配操作
 */
export function useDeptPage(options: UseDeptPageOptions) {
  /** 当前组织对应的部门表格 */
  const table = useDeptTable(options.selectedOrg)

  // 操作成功后统一调用 table.refresh，保持树表与后端一致
  const operate = useDeptOperate({
    selectedOrg: options.selectedOrg,
    refreshDepartments: table.refresh,
  })

  return {
    ...table,
    ...operate,
    selectedOrg: options.selectedOrg,
  }
}

export type UseDeptPageReturn = ReturnType<typeof useDeptPage>
