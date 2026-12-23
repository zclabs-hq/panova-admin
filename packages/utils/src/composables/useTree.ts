import { computed, shallowRef } from 'vue'
import { retainExpandedIds } from '../lib/tree'

/**
 * 管理树形列表的展开状态；全部展开只处理当前看得见的节点
 * @param getExpandableIds 获取当前可展开节点 id 集合，搜索过滤后会随之变化；id 可以是字符串或数字
 * @returns 展开节点集合与单节点、整树切换和清理方法
 */
export function useTree<TId extends string | number = string>(getExpandableIds: () => Set<TId>) {
  /** 当前展开节点的 ID 集合，每次变化都整体换成新集合 */
  const expandedIds = shallowRef(new Set<TId>())

  /** 是否已全部展开：只看当前可展开（搜索过滤后）的节点是否都在展开集合里 */
  const isAllExpanded = computed(() => {
    const expandable = getExpandableIds()

    if (expandable.size === 0) {
      return false
    }
    for (const id of expandable) {
      if (!expandedIds.value.has(id)) {
        return false
      }
    }
    return true
  })

  /**
   * 切换单节点展开状态
   *
   * @param id 要展开或收起的树节点 ID
   */
  function toggleExpand(id: TId) {
    // 展开集合的独立副本，用替换引用触发更新
    const next = new Set(expandedIds.value)

    if (next.has(id)) {
      next.delete(id)
    }
    else {
      next.add(id)
    }
    expandedIds.value = next
  }

  /** 切换全部展开/折叠 */
  function toggleExpandAll() {
    if (isAllExpanded.value) {
      expandedIds.value = new Set()
      return
    }
    // 搜索后仍保留用户之前手动展开的节点
    expandedIds.value = new Set([
      ...expandedIds.value,
      ...getExpandableIds(),
    ])
  }

  /**
   * 树数据更新后，移除已经不存在的展开节点
   *
   * @param nextExpandable 更新后仍可展开的节点
   */
  function retainExpanded(nextExpandable: Set<TId>) {
    expandedIds.value = retainExpandedIds(expandedIds.value, nextExpandable)
  }

  return {
    expandedIds,
    isAllExpanded,
    toggleExpand,
    toggleExpandAll,
    retainExpanded,
  }
}
