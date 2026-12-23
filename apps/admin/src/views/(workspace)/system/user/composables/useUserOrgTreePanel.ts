import type { SysOrgTreeResult } from '@panova/framework/service/api'
import { fetchOrgTree } from '@panova/framework/service/api'
import { useBoolean } from '@panova/utils/composables/useBoolean'
import { useRaceGuard } from '@panova/utils/composables/useRaceGuard'
import { useTree } from '@panova/utils/composables/useTree'
import { collectExpandableIds } from '@panova/utils/tree'
import { computed, ref, shallowRef } from 'vue'
import { filterOrgTree, findOrgNode, flattenOrgTree } from '@/views/(workspace)/system/org'

/**
 * 组织树数据源、过滤、展开与选中状态
 *
 * @returns 组织树扁平节点、选中与展开状态、「仅看未分配」开关及其操作方法
 */
export function useUserOrgTreePanel() {
  /** 只让最新组织树请求回写状态 */
  const { loading: rootLoading, run } = useRaceGuard()

  /** 完整用户筛选组织树 */
  const orgTree = shallowRef<SysOrgTreeResult[]>([])

  /** 左侧组织树搜索词 */
  const rootKeyword = ref('')

  /** 当前选中的组织节点 */
  const selectedOrg = ref<Nullable<SysOrgTreeResult>>(null)

  // 仅查询未分配组织的用户；开启后忽略左侧组织选中并发送 unassigned=1
  const { state: unassignedOnly, setValue: setUnassignedOnly } = useBoolean()

  /** 按搜索词筛出的组织树 */
  const filteredOrgTree = computed(() => filterOrgTree(orgTree.value, rootKeyword.value))

  /** 当前组织树的展开状态 */
  const { expandedIds, isAllExpanded, toggleExpand, toggleExpandAll, retainExpanded } = useTree(
    () => collectExpandableIds(filteredOrgTree.value),
  )

  /** 展开后可见的组织节点 */
  const flatOrgNodes = computed(() => flattenOrgTree(filteredOrgTree.value, expandedIds.value))

  /**
   * 选择组织节点
   *
   * @param node 用户选中的组织
   */
  function selectOrg(node: SysOrgTreeResult) {
    selectedOrg.value = findOrgNode(orgTree.value, node.id)
  }

  /** 加载组织树，并设置默认选中和展开的节点 */
  async function refresh() {
    await run(async (isStale) => {
      const response = await fetchOrgTree()

      if (isStale()) {
        return
      }
      orgTree.value = response
      retainExpanded(collectExpandableIds(orgTree.value))
      // 数据刷新后更新选中节点；首次加载时默认选中第一项
      if (selectedOrg.value) {
        selectedOrg.value = findOrgNode(orgTree.value, selectedOrg.value.id)
      }
      selectedOrg.value ??= orgTree.value[0] ?? null
    })
  }

  return {
    rootLoading,
    flatOrgNodes,
    selectedOrg,
    rootKeyword,
    expandedIds,
    isAllExpanded,
    unassignedOnly,
    setUnassignedOnly,
    selectOrg,
    toggleExpand,
    toggleExpandAll,
    refresh,
  }
}
