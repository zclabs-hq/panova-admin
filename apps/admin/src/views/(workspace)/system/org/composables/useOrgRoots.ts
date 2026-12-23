import type { SysOrgTreeResult } from '@panova/framework/service/api'
import type { OrgFormValues } from '../shared/org-form'
import { fetchOrgCreate, fetchOrgDelete, fetchOrgTree, fetchOrgUpdate } from '@panova/framework/service/api'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { useTree } from '@panova/utils/composables/useTree'
import { collectExpandableIds } from '@panova/utils/tree'
import { computed, ref, shallowRef } from 'vue'
import { buildOrgCreateParams, buildOrgUpdateParams } from '../shared/org-form'
import { filterOrgTree, findOrgNode, flattenOrgTree, ROOT_PARENT_ID } from '../shared/org-tree'

/**
 * 组织树数据源与选择状态
 *
 * @returns 组织树的扁平节点、选中与展开状态，以及增删改和刷新方法
 */
export function useOrgRoots() {
  /** 只让最新组织树请求回写状态 */
  const { loading: rootLoading, run } = useRaceGuard()

  /** 完整组织树数据 */
  const orgTree = shallowRef<SysOrgTreeResult[]>([])

  /** 左侧组织树搜索词 */
  const rootKeyword = ref('')

  /** 当前选中的组织节点 */
  const selectedOrg = ref<Nullable<SysOrgTreeResult>>(null)

  /** 按搜索词筛出的组织树 */
  const filteredOrgTree = computed(() => filterOrgTree(orgTree.value, rootKeyword.value))

  /** 当前组织树的展开节点状态 */
  const { expandedIds, isAllExpanded, toggleExpand, toggleExpandAll, retainExpanded } = useTree(
    () => collectExpandableIds(filteredOrgTree.value),
  )

  /** 按展开状态展平的可见组织节点 */
  const flatOrgNodes = computed(() => flattenOrgTree(filteredOrgTree.value, expandedIds.value))

  /**
   * 选择组织，并以最新完整树节点替换列表中的浅层节点
   *
   * @param node 用户选中的组织
   */
  function selectOrg(node: SysOrgTreeResult) {
    selectedOrg.value = findOrgNode(orgTree.value, node.id)
  }

  /**
   * 刷新后只选中一次最新节点，保留等待期间用户切换的组织
   *
   * @param preferredId 编辑后优先选中的组织
   */
  async function refresh(preferredId?: string) {
    const previous = selectedOrg.value

    await run(async (isStale) => {
      const nextTree = await fetchOrgTree()

      if (isStale()) {
        return
      }
      orgTree.value = nextTree
      retainExpanded(collectExpandableIds(orgTree.value))

      const id = selectedOrg.value === previous && preferredId
        ? preferredId
        : selectedOrg.value?.id

      selectedOrg.value = (id
        ? findOrgNode(nextTree, id)
        : null) ?? nextTree[0] ?? null
    })
  }

  /**
   * 创建组织后刷新树，并展开新组织所在的父级
   *
   * @param value 当前输入或选择的值
   */
  async function createOrg(value: OrgFormValues) {
    await fetchOrgCreate(buildOrgCreateParams(value))
    if (value.parentId !== ROOT_PARENT_ID) {
      expandedIds.value = new Set([...expandedIds.value, value.parentId])
    }
    await refresh()
  }

  /**
   * 更新组织后刷新树，并保持当前编辑组织选中
   *
   * @param row 编辑前的组织行，提供 id 与乐观锁 version
   * @param value 表单提交值
   * @param cascade 状态变更是否同步到下级组织和其中的部门
   */
  async function updateOrg(row: SysOrgTreeResult, value: OrgFormValues, cascade = false) {
    await fetchOrgUpdate({
      ...buildOrgUpdateParams(row, value),
      cascade,
    })
    await refresh(row.id)
  }

  /**
   * 删除组织后刷新树，并重新选中默认组织
   *
   * @param row 刚刚删除的组织
   */
  async function deleteOrg(row: SysOrgTreeResult) {
    await fetchOrgDelete([row.id])
    selectedOrg.value = null
    await refresh()
  }

  return {
    rootLoading,
    flatOrgNodes,
    selectedOrg,
    rootKeyword,
    expandedIds,
    isAllExpanded,
    selectOrg,
    toggleExpand,
    toggleExpandAll,
    refresh,
    createOrg,
    updateOrg,
    deleteOrg,
  }
}
