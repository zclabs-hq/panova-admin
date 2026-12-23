import { useDeptPage } from './useDeptPage'
import { useOrgOperate } from './useOrgOperate'
import { useOrgRoots } from './useOrgRoots'

/**
 * 组织页：左侧组织树，右侧部门表格，组织和部门各有独立的新增、编辑和删除
 *
 * @returns 组织树、部门表格和组织增删改操作
 */
export function useOrgPage() {
  /** 组织树的数据源与选择状态 */
  const roots = useOrgRoots()

  // 左侧切换组织后，右侧部门表同步重新查询；组织增删改由 orgOperate 处理
  const deptPage = useDeptPage({ selectedOrg: roots.selectedOrg })

  /** 组织新建、编辑和删除流程 */
  const orgOperate = useOrgOperate({
    createOrg: roots.createOrg,
    updateOrg: roots.updateOrg,
    deleteOrg: roots.deleteOrg,
  })

  // 进入页面拉组织树并默认选中第一项
  void roots.refresh()

  return {
    roots,
    deptPage,
    orgOperate,
  }
}

export type UseOrgPageReturn = ReturnType<typeof useOrgPage>
export type OrgOperateCtx = UseOrgPageReturn['orgOperate']
export type OrgDeptPageCtx = UseOrgPageReturn['deptPage']
