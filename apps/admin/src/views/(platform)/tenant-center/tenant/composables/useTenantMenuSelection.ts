import type { TenantModuleChange, TenantModuleFilter, TenantModuleNode, TenantModuleNodeState } from '../shared/tenant-module'
import { useMenuLabel } from '@panova/framework/composables/useMenuLabel'
import { useTree } from '@panova/utils/composables/useTree'
import { collectExpandableIds } from '@panova/utils/tree'
import { computed, ref, watch } from 'vue'
import { buildTenantModuleIndex, filterTenantMenuIds, normalizeSelection, reconcileAncestors } from '../shared/tenant-module'

/** 菜单勾选的数据来源，草稿由使用方保存 */
interface TenantMenuSelectionOptions {
  /** 可分配菜单树 */
  tree: () => TenantModuleNode[]
  /** 当前勾选草稿 */
  selection: () => Set<string>
  /** 写回整理后的勾选草稿 */
  setSelection: (next: Set<string>) => void
  /** 已保存的勾选，用于标记增减；不传时不标记 */
  baseline?: () => Set<string>
  /** 正在读取菜单 */
  loading: () => boolean
  /** 首次读取菜单 */
  firstLoading: () => boolean
}

/**
 * 租户菜单开通和套餐菜单模板共用的勾选、搜索、筛选与展开状态
 *
 * @param options 菜单树、勾选草稿和加载状态
 * @returns 菜单选择面板需要的状态和操作
 */
export function useTenantMenuSelection(options: TenantMenuSelectionOptions) {
  const { menuName } = useMenuLabel()

  /** 按菜单名称搜索 */
  const keyword = ref('')

  /** 按开通状态筛选 */
  const filter = ref<TenantModuleFilter>('all')

  const assignableTree = computed(options.tree)

  /** 缓存各节点的下级 ID 和父子关系，供勾选与筛选时查找 */
  const index = computed(() => buildTenantModuleIndex(assignableTree.value))

  const selection = computed(options.selection)

  const expansion = useTree(() => collectExpandableIds(assignableTree.value))

  // 默认收起，刷新只清理已不存在的目录
  watch(() => collectExpandableIds(assignableTree.value), next => expansion.retainExpanded(next), { immediate: true })

  /** 搜索和状态筛选命中的节点，没有筛选时为 null */
  const matchedIds = computed(() => filterTenantMenuIds(assignableTree.value, selection.value, keyword.value, filter.value, menuName))

  /** 可分配的页面，目录不计数 */
  const pages = computed(() => [
    ...index.value.nodeById.values(),
  ].filter(node => node.children.length === 0))

  /** 已勾选的页面数量 */
  const selectedPageCount = computed(() => pages.value.filter(node => selection.value.has(node.id)).length)

  /**
   * 菜单是否在勾选草稿中
   * @param id 菜单 ID
   */
  function isChecked(id: string): boolean {
    return selection.value.has(id)
  }

  /**
   * 目录下的全部后代 ID，不含自身
   * @param node 菜单节点
   */
  function descendantIds(node: TenantModuleNode): string[] {
    return (index.value.subtreeIdsById.get(node.id) ?? []).filter(id => id !== node.id)
  }

  /**
   * 目录下可分配的后代数量
   * @param node 菜单节点
   */
  function descendantCount(node: TenantModuleNode): number {
    return descendantIds(node).length
  }

  /**
   * 目录下已勾选的后代数量
   * @param node 菜单节点
   */
  function selectedDescendantCount(node: TenantModuleNode): number {
    return descendantIds(node).filter(isChecked).length
  }

  /**
   * 后代全部勾选为选中，部分勾选为半选；页面只看自身
   * @param node 菜单节点
   */
  function getNodeState(node: TenantModuleNode): TenantModuleNodeState {
    const total = descendantCount(node)

    if (total === 0) {
      return isChecked(node.id)
        ? 'checked'
        : 'unchecked'
    }

    const selected = selectedDescendantCount(node)

    if (selected === total)
      return 'checked'
    return selected > 0 || isChecked(node.id)
      ? 'indeterminate'
      : 'unchecked'
  }

  /**
   * 页面相对已保存状态的变化，目录不标记
   * @param node 菜单节点
   */
  function getChange(node: TenantModuleNode): Nullable<TenantModuleChange> {
    const baseline = options.baseline?.()

    if (!baseline || node.children.length > 0)
      return null

    const saved = baseline.has(node.id)

    if (saved === isChecked(node.id))
      return null
    return saved ? 'removed' : 'added'
  }

  /**
   * 勾选目录时同时勾选其下级，取消时一并取消；勾选页面时补齐上级目录，取消后保留仍有已选页面的目录
   * @param node 菜单节点
   * @param checked 是否勾选
   */
  function toggleModule(node: TenantModuleNode, checked: boolean) {
    // 1. 复制勾选草稿，整组更新当前节点及其下级
    const next = new Set(selection.value)

    for (const id of index.value.subtreeIdsById.get(node.id) ?? [node.id]) {
      if (checked)
        next.add(id)
      else
        next.delete(id)
    }

    // 2. 勾选时补齐上级，取消时仅保留仍有已选页面的上级
    const parentId = index.value.parentById.get(node.id) ?? null

    if (checked) {
      for (let id = parentId; id; id = index.value.parentById.get(id) ?? null)
        next.add(id)
    }
    else {
      reconcileAncestors(next, index.value, parentId)
    }

    // 3. 移除已不可分配的菜单并补齐目录，再写回草稿
    options.setSelection(normalizeSelection(next, index.value))
  }

  return {
    assignableTree,
    index,
    pages,
    selectedPageCount,
    keyword,
    filter,
    matchedIds,
    expandedIds: expansion.expandedIds,
    isAllExpanded: expansion.isAllExpanded,
    toggleExpand: expansion.toggleExpand,
    toggleExpandAll: expansion.toggleExpandAll,
    loading: computed(options.loading),
    firstLoading: computed(options.firstLoading),
    isChecked,
    descendantCount,
    selectedDescendantCount,
    getNodeState,
    getChange,
    toggleModule,
    setKeyword: (value: string) => { keyword.value = value },
    setFilter: (value: TenantModuleFilter) => { filter.value = value },
  }
}

/** 菜单选择面板的状态和操作 */
export type TenantMenuSelectState = ReturnType<typeof useTenantMenuSelection>
